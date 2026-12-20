import { createAppInfo } from "@curriculum-craft/shared";
import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import { parseEnv, type ApiEnv } from "./config/env.js";
import { createDatabaseConnection, type DatabaseConnection } from "./db/client.js";
import { registerAtsRoutes } from "./modules/ats/http/ats.routes.js";
import { DocumentCompileService } from "./modules/documents/application/document-compile.service.js";
import { registerDocumentRoutes } from "./modules/documents/http/document.routes.js";
import { CliLatexCompiler } from "./modules/documents/infrastructure/cli-latex-compiler.js";
import { UnpdfInspector } from "./modules/documents/infrastructure/unpdf-inspector.js";
import type { LatexCompilerPort } from "./modules/documents/ports/latex-compiler.port.js";
import type { PdfInspectorPort } from "./modules/documents/ports/pdf-inspector.port.js";
import { ResumeService } from "./modules/resumes/application/resume.service.js";
import { registerResumeRoutes } from "./modules/resumes/http/resume.routes.js";
import { DrizzleResumeRepository } from "./modules/resumes/infrastructure/drizzle-resume.repository.js";
import { InMemoryResumeRepository } from "./modules/resumes/infrastructure/in-memory-resume.repository.js";
import type { ResumeRepository } from "./modules/resumes/ports/resume.repository.js";
import { registerErrorHandler } from "./shared/errors.js";

export interface BuildAppOptions {
  env?: ApiEnv;
  logger?: boolean;
  db?: DatabaseConnection;
  resumeRepository?: ResumeRepository;
  latexCompiler?: LatexCompilerPort;
  pdfInspector?: PdfInspectorPort;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const env = options.env ?? parseEnv();
  const isTest = env.NODE_ENV === "test";

  const app = Fastify({
    logger: options.logger ?? (isTest ? false : { level: env.LOG_LEVEL }),
  });

  const ownsDbConnection = !options.db && Boolean(env.DATABASE_URL) && !isTest;
  const dbConnection =
    options.db ??
    (ownsDbConnection && env.DATABASE_URL ? createDatabaseConnection(env.DATABASE_URL) : undefined);

  if (ownsDbConnection && dbConnection) {
    app.addHook("onClose", async () => {
      await dbConnection.close();
    });
  }

  await app.register(cors, {
    origin: env.WEB_URL,
    credentials: false,
  });

  registerErrorHandler(app);

  app.get("/health", async () => {
    const database = dbConnection
      ? (await dbConnection.checkHealth())
        ? ("up" as const)
        : ("down" as const)
      : ("not_configured" as const);

    return {
      status: database === "down" ? ("degraded" as const) : ("ok" as const),
      service: "api" as const,
      database,
      app: createAppInfo(),
      aiProvider: env.AI_DEFAULT_PROVIDER,
      latexEngine: env.LATEX_ENGINE,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  });

  app.get("/api/v1/info", async () => {
    return {
      app: createAppInfo(),
      features: {
        localFirst: true,
        authEnabled: false,
        latexOnDemand: true,
        costAwareAi: true,
      },
    };
  });

  const resumeRepository =
    options.resumeRepository ??
    (dbConnection ? new DrizzleResumeRepository(dbConnection.db) : new InMemoryResumeRepository());
  const resumeService = new ResumeService(resumeRepository);

  const latexCompiler =
    options.latexCompiler ??
    new CliLatexCompiler({
      engine: env.LATEX_ENGINE,
      timeoutMs: env.LATEX_COMPILE_TIMEOUT_MS,
    });
  const pdfInspector = options.pdfInspector ?? new UnpdfInspector();
  const documentCompileService = new DocumentCompileService(
    resumeRepository,
    latexCompiler,
    pdfInspector,
    env.PDF_STORAGE_DIR,
  );

  registerResumeRoutes(app, resumeService);
  registerDocumentRoutes(app, resumeService, documentCompileService);
  registerAtsRoutes(app, resumeService, documentCompileService);

  return app;
}
