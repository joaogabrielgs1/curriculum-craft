import type { CreateResumeInput, ResumeLanguage, ResumeTemplateId } from "@curriculum-craft/shared";

export function createStarterResumeInput(options: {
  title: string;
  language: ResumeLanguage;
  targetRole?: string;
  templateId: ResumeTemplateId;
}): CreateResumeInput {
  const isEn = options.language === "en";

  return {
    title: options.title,
    language: options.language,
    targetRole: options.targetRole?.trim() || (isEn ? "Backend Engineer" : "Engenheiro Backend"),
    templateId: options.templateId,
    content: {
      contact: {
        fullName: isEn ? "Your Full Name" : "Seu Nome Completo",
        email: "seu.email@exemplo.com",
        location: isEn ? "Remote / Brazil" : "Brasil (Remoto)",
      },
      summary: isEn
        ? "Backend & AI software engineer focused on TypeScript, Node.js, PostgreSQL, Docker, and reliable distributed systems."
        : "Engenheiro de Software Backend & IA focado em TypeScript, Node.js, PostgreSQL, Docker e sistemas confiáveis.",
      experiences: [
        {
          id: "exp-1",
          company: isEn ? "Example Tech" : "Empresa Exemplo",
          role: isEn ? "Backend Engineer" : "Desenvolvedor Backend",
          location: isEn ? "Remote" : "Remoto",
          startDate: isEn ? "Jan 2024" : "Jan 2024",
          current: true,
          bullets: isEn
            ? [
                "Built modular REST APIs in Node.js and TypeScript with automated Vitest suites.",
                "Containerized services with Docker Compose and PostgreSQL, improving local onboarding speed.",
              ]
            : [
                "Desenvolveu APIs REST modulares em Node.js e TypeScript com testes automatizados em Vitest.",
                "Containerizou serviços com Docker Compose e PostgreSQL, reduzindo tempo de setup local.",
              ],
        },
      ],
      projects: [
        {
          id: "proj-1",
          name: "CurriculumCraft",
          description: isEn
            ? "Local-first platform for ATS-friendly LaTeX resumes and cost-aware AI optimization."
            : "Plataforma local-first para currículos em LaTeX otimizados para ATS e IA econômica.",
          technologies: ["TypeScript", "Fastify", "PostgreSQL", "Docker"],
          bullets: isEn
            ? ["Designed modular Ports & Adapters backend with on-demand TinyTeX PDF compilation."]
            : [
                "Projetou backend modular Ports & Adapters com compilação PDF sob demanda via TinyTeX.",
              ],
        },
      ],
      leadership: [],
      education: [
        {
          id: "edu-1",
          institution: isEn ? "Your University" : "Sua Universidade",
          degree: isEn ? "B.S. in Computer Science" : "Bacharelado em Ciência da Computação",
          location: isEn ? "Brazil" : "Brasil",
          startDate: "2021",
          endDate: "2025",
          highlights: [],
        },
      ],
      certifications: [],
      skills: [
        {
          category: isEn ? "Backend & Data" : "Backend & Dados",
          items: ["Node.js", "TypeScript", "PostgreSQL", "REST APIs", "Drizzle ORM"],
        },
        {
          category: isEn ? "Infrastructure & Tools" : "Infraestrutura & Ferramentas",
          items: ["Docker", "Git", "GitHub Actions", "Vitest", "Linux"],
        },
      ],
      languages: [
        { name: isEn ? "Portuguese" : "Português", proficiency: isEn ? "Native" : "Nativo" },
        { name: isEn ? "English" : "Inglês", proficiency: isEn ? "Advanced" : "Avançado" },
      ],
    },
  };
}
