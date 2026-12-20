import type { ResumeContent, ResumeLanguage, ResumeTemplateId } from "@curriculum-craft/shared";
import { Plus, Trash2 } from "lucide-react";

export interface ResumeDraft {
  title: string;
  targetRole: string;
  language: ResumeLanguage;
  templateId: ResumeTemplateId;
  content: ResumeContent;
  customLatex: string | null;
}

interface ResumeFormEditorProps {
  draft: ResumeDraft;
  onChange: (next: ResumeDraft) => void;
}

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500";
const labelClass = "block text-xs font-medium text-slate-300 mb-1";

function linesToArray(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function csvToArray(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function optionalOrUndefined(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function ResumeFormEditor({ draft, onChange }: ResumeFormEditorProps) {
  const { content } = draft;

  const updateContent = (patch: Partial<ResumeContent>) => {
    onChange({ ...draft, content: { ...content, ...patch } });
  };

  const updateContact = (patch: Partial<ResumeContent["contact"]>) => {
    updateContent({ contact: { ...content.contact, ...patch } });
  };

  return (
    <div className="space-y-6">
      {/* Metadados e Template ATS */}
      <fieldset className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-4">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Identificação & Template ATS
        </legend>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label htmlFor="resume-title" className={labelClass}>
              Nome deste currículo *
            </label>
            <input
              id="resume-title"
              name="title"
              type="text"
              required
              value={draft.title}
              onChange={(e) => onChange({ ...draft, title: e.target.value })}
              className={inputClass}
              placeholder="Ex.: Backend Node.js (PT-BR)"
            />
          </div>

          <div>
            <label htmlFor="resume-target-role" className={labelClass}>
              Cargo / Foco alvo
            </label>
            <input
              id="resume-target-role"
              name="targetRole"
              type="text"
              value={draft.targetRole}
              onChange={(e) => onChange({ ...draft, targetRole: e.target.value })}
              className={inputClass}
              placeholder="Ex.: Backend Engineer, AI Engineer"
            />
          </div>

          <div>
            <label htmlFor="resume-language" className={labelClass}>
              Idioma do template
            </label>
            <select
              id="resume-language"
              name="language"
              value={draft.language}
              onChange={(e) => onChange({ ...draft, language: e.target.value as ResumeLanguage })}
              className={inputClass}
            >
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en">English (International)</option>
            </select>
          </div>

          <div>
            <label htmlFor="resume-template" className={labelClass}>
              Template LaTeX ATS
            </label>
            <select
              id="resume-template"
              name="templateId"
              value={draft.templateId}
              onChange={(e) =>
                onChange({ ...draft, templateId: e.target.value as ResumeTemplateId })
              }
              className={inputClass}
            >
              <option value="classic-harvard-ats">Classic Harvard ATS (tabularx)</option>
              <option value="ultra-ats-linear">Ultra ATS Linear (zero tabelas)</option>
            </select>
          </div>
        </div>
      </fieldset>

      {/* Contato */}
      <fieldset className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Contato & Links
        </legend>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label htmlFor="contact-name" className={labelClass}>
              Nome completo *
            </label>
            <input
              id="contact-name"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              value={content.contact.fullName}
              onChange={(e) => updateContact({ fullName: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="contact-email" className={labelClass}>
              E-mail *
            </label>
            <input
              id="contact-email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              required
              value={content.contact.email}
              onChange={(e) => updateContact({ email: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="contact-location" className={labelClass}>
              Localização
            </label>
            <input
              id="contact-location"
              name="location"
              type="text"
              value={content.contact.location ?? ""}
              onChange={(e) => updateContact({ location: optionalOrUndefined(e.target.value) })}
              className={inputClass}
              placeholder="São Paulo, Brasil"
            />
          </div>

          <div>
            <label htmlFor="contact-phone" className={labelClass}>
              Telefone
            </label>
            <input
              id="contact-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              value={content.contact.phone ?? ""}
              onChange={(e) => updateContact({ phone: optionalOrUndefined(e.target.value) })}
              className={inputClass}
              placeholder="+55 11 99999-0000"
            />
          </div>

          <div>
            <label htmlFor="contact-linkedin" className={labelClass}>
              LinkedIn (URL completa)
            </label>
            <input
              id="contact-linkedin"
              name="linkedin"
              type="url"
              spellCheck={false}
              value={content.contact.linkedin ?? ""}
              onChange={(e) => updateContact({ linkedin: optionalOrUndefined(e.target.value) })}
              className={inputClass}
              placeholder="https://linkedin.com/in/usuario"
            />
          </div>

          <div>
            <label htmlFor="contact-github" className={labelClass}>
              GitHub (URL completa)
            </label>
            <input
              id="contact-github"
              name="github"
              type="url"
              spellCheck={false}
              value={content.contact.github ?? ""}
              onChange={(e) => updateContact({ github: optionalOrUndefined(e.target.value) })}
              className={inputClass}
              placeholder="https://github.com/usuario"
            />
          </div>
        </div>
      </fieldset>

      {/* Resumo */}
      <fieldset className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Resumo Profissional (Opcional)
        </legend>
        <label htmlFor="resume-summary" className={labelClass}>
          2–3 linhas objetivas com stack principal e foco de atuação (deixe vazio para omitir seção)
        </label>
        <textarea
          id="resume-summary"
          name="summary"
          rows={3}
          value={content.summary ?? ""}
          onChange={(e) => updateContent({ summary: optionalOrUndefined(e.target.value) })}
          className={inputClass}
        />
      </fieldset>

      {/* Experiências */}
      <fieldset className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-4">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Experiência Profissional ({content.experiences.length})
        </legend>

        {content.experiences.map((exp, idx) => (
          <div
            key={exp.id}
            className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Experiência #{idx + 1}</span>
              <button
                type="button"
                onClick={() =>
                  updateContent({
                    experiences: content.experiences.filter((_, i) => i !== idx),
                  })
                }
                className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remover
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor={`exp-company-${idx}`} className={labelClass}>
                  Empresa *
                </label>
                <input
                  id={`exp-company-${idx}`}
                  type="text"
                  required
                  value={exp.company}
                  onChange={(e) => {
                    const next = [...content.experiences];
                    next[idx] = { ...exp, company: e.target.value };
                    updateContent({ experiences: next });
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor={`exp-role-${idx}`} className={labelClass}>
                  Cargo *
                </label>
                <input
                  id={`exp-role-${idx}`}
                  type="text"
                  required
                  value={exp.role}
                  onChange={(e) => {
                    const next = [...content.experiences];
                    next[idx] = { ...exp, role: e.target.value };
                    updateContent({ experiences: next });
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor={`exp-loc-${idx}`} className={labelClass}>
                  Local / Modalidade
                </label>
                <input
                  id={`exp-loc-${idx}`}
                  type="text"
                  value={exp.location ?? ""}
                  onChange={(e) => {
                    const next = [...content.experiences];
                    next[idx] = { ...exp, location: optionalOrUndefined(e.target.value) };
                    updateContent({ experiences: next });
                  }}
                  className={inputClass}
                  placeholder="Remoto"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor={`exp-start-${idx}`} className={labelClass}>
                    Início *
                  </label>
                  <input
                    id={`exp-start-${idx}`}
                    type="text"
                    required
                    value={exp.startDate}
                    onChange={(e) => {
                      const next = [...content.experiences];
                      next[idx] = { ...exp, startDate: e.target.value };
                      updateContent({ experiences: next });
                    }}
                    className={inputClass}
                    placeholder="Jan 2024"
                  />
                </div>
                <div>
                  <label htmlFor={`exp-end-${idx}`} className={labelClass}>
                    Fim (vazio = Atual)
                  </label>
                  <input
                    id={`exp-end-${idx}`}
                    type="text"
                    value={exp.endDate ?? ""}
                    onChange={(e) => {
                      const end = optionalOrUndefined(e.target.value);
                      const next = [...content.experiences];
                      next[idx] = { ...exp, endDate: end, current: !end };
                      updateContent({ experiences: next });
                    }}
                    className={inputClass}
                    placeholder="Atual"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor={`exp-bullets-${idx}`} className={labelClass}>
                Conquistas / Bullets (1 por linha — evite 1ª pessoa)
              </label>
              <textarea
                id={`exp-bullets-${idx}`}
                rows={3}
                value={exp.bullets.join("\n")}
                onChange={(e) => {
                  const next = [...content.experiences];
                  next[idx] = { ...exp, bullets: linesToArray(e.target.value) };
                  updateContent({ experiences: next });
                }}
                className={inputClass}
              />
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() =>
            updateContent({
              experiences: [
                ...content.experiences,
                {
                  id: `exp-${Date.now()}`,
                  company: "",
                  role: "",
                  location: "Remoto",
                  startDate: "Jan 2025",
                  current: true,
                  bullets: [],
                },
              ],
            })
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-700 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-slate-800/60"
        >
          <Plus className="h-3.5 w-3.5" /> Adicionar experiência
        </button>
      </fieldset>

      {/* Projetos */}
      <fieldset className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-4">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Projetos ({content.projects.length})
        </legend>

        {content.projects.map((proj, idx) => (
          <div
            key={proj.id}
            className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Projeto #{idx + 1}</span>
              <button
                type="button"
                onClick={() =>
                  updateContent({
                    projects: content.projects.filter((_, i) => i !== idx),
                  })
                }
                className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remover
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor={`proj-name-${idx}`} className={labelClass}>
                  Nome do projeto *
                </label>
                <input
                  id={`proj-name-${idx}`}
                  type="text"
                  required
                  value={proj.name}
                  onChange={(e) => {
                    const next = [...content.projects];
                    next[idx] = { ...proj, name: e.target.value };
                    updateContent({ projects: next });
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor={`proj-url-${idx}`} className={labelClass}>
                  URL (GitHub / Demo)
                </label>
                <input
                  id={`proj-url-${idx}`}
                  type="url"
                  spellCheck={false}
                  value={proj.url ?? ""}
                  onChange={(e) => {
                    const next = [...content.projects];
                    next[idx] = { ...proj, url: optionalOrUndefined(e.target.value) };
                    updateContent({ projects: next });
                  }}
                  className={inputClass}
                  placeholder="https://github.com/..."
                />
              </div>
            </div>

            <div>
              <label htmlFor={`proj-tech-${idx}`} className={labelClass}>
                Tecnologias (separadas por vírgula)
              </label>
              <input
                id={`proj-tech-${idx}`}
                type="text"
                value={proj.technologies.join(", ")}
                onChange={(e) => {
                  const next = [...content.projects];
                  next[idx] = { ...proj, technologies: csvToArray(e.target.value) };
                  updateContent({ projects: next });
                }}
                className={inputClass}
                placeholder="TypeScript, Fastify, PostgreSQL, Docker"
              />
            </div>

            <div>
              <label htmlFor={`proj-bullets-${idx}`} className={labelClass}>
                Bullets de impacto (1 por linha)
              </label>
              <textarea
                id={`proj-bullets-${idx}`}
                rows={2}
                value={proj.bullets.join("\n")}
                onChange={(e) => {
                  const next = [...content.projects];
                  next[idx] = { ...proj, bullets: linesToArray(e.target.value) };
                  updateContent({ projects: next });
                }}
                className={inputClass}
              />
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() =>
            updateContent({
              projects: [
                ...content.projects,
                {
                  id: `proj-${Date.now()}`,
                  name: "",
                  technologies: [],
                  bullets: [],
                },
              ],
            })
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-700 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-slate-800/60"
        >
          <Plus className="h-3.5 w-3.5" /> Adicionar projeto
        </button>
      </fieldset>

      {/* Habilidades e Idiomas */}
      <fieldset className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-4">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Habilidades Técnicas & Idiomas
        </legend>

        <div className="space-y-2.5">
          {content.skills.map((group, idx) => (
            <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
              <div className="md:col-span-4">
                <label htmlFor={`skill-cat-${idx}`} className={labelClass}>
                  Categoria
                </label>
                <input
                  id={`skill-cat-${idx}`}
                  type="text"
                  required
                  value={group.category}
                  onChange={(e) => {
                    const next = [...content.skills];
                    next[idx] = { ...group, category: e.target.value };
                    updateContent({ skills: next });
                  }}
                  className={inputClass}
                  placeholder="Backend"
                />
              </div>
              <div className="md:col-span-7">
                <label htmlFor={`skill-items-${idx}`} className={labelClass}>
                  Habilidades (separadas por vírgula)
                </label>
                <input
                  id={`skill-items-${idx}`}
                  type="text"
                  required
                  value={group.items.join(", ")}
                  onChange={(e) => {
                    const next = [...content.skills];
                    next[idx] = { ...group, items: csvToArray(e.target.value) };
                    updateContent({ skills: next });
                  }}
                  className={inputClass}
                  placeholder="Node.js, TypeScript, PostgreSQL"
                />
              </div>
              <div className="md:col-span-1">
                <button
                  type="button"
                  aria-label={`Remover categoria ${group.category || idx + 1}`}
                  onClick={() =>
                    updateContent({ skills: content.skills.filter((_, i) => i !== idx) })
                  }
                  className="w-full py-2 rounded-lg border border-slate-700 text-rose-400 hover:bg-rose-500/10 flex justify-center"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() =>
              updateContent({
                skills: [...content.skills, { category: "Nova Categoria", items: ["Skill"] }],
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-700 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-slate-800/60"
          >
            <Plus className="h-3.5 w-3.5" /> Adicionar categoria de habilidades
          </button>
        </div>

        <div className="pt-3 border-t border-slate-800 space-y-2.5">
          <p className="text-xs font-medium text-slate-400">Idiomas</p>
          {content.languages.map((lang, idx) => (
            <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
              <div className="md:col-span-5">
                <label htmlFor={`lang-name-${idx}`} className={labelClass}>
                  Idioma
                </label>
                <input
                  id={`lang-name-${idx}`}
                  type="text"
                  required
                  value={lang.name}
                  onChange={(e) => {
                    const next = [...content.languages];
                    next[idx] = { ...lang, name: e.target.value };
                    updateContent({ languages: next });
                  }}
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-6">
                <label htmlFor={`lang-prof-${idx}`} className={labelClass}>
                  Nível
                </label>
                <input
                  id={`lang-prof-${idx}`}
                  type="text"
                  required
                  value={lang.proficiency}
                  onChange={(e) => {
                    const next = [...content.languages];
                    next[idx] = { ...lang, proficiency: e.target.value };
                    updateContent({ languages: next });
                  }}
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-1">
                <button
                  type="button"
                  aria-label={`Remover idioma ${lang.name || idx + 1}`}
                  onClick={() =>
                    updateContent({ languages: content.languages.filter((_, i) => i !== idx) })
                  }
                  className="w-full py-2 rounded-lg border border-slate-700 text-rose-400 hover:bg-rose-500/10 flex justify-center"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              updateContent({
                languages: [...content.languages, { name: "Inglês", proficiency: "Intermediário" }],
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-700 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-slate-800/60"
          >
            <Plus className="h-3.5 w-3.5" /> Adicionar idioma
          </button>
        </div>
      </fieldset>

      {/* Formação Acadêmica */}
      <fieldset className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-4">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Formação Acadêmica ({content.education.length})
        </legend>

        {content.education.map((edu, idx) => (
          <div
            key={edu.id}
            className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Formação #{idx + 1}</span>
              <button
                type="button"
                onClick={() =>
                  updateContent({
                    education: content.education.filter((_, i) => i !== idx),
                  })
                }
                className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remover
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor={`edu-inst-${idx}`} className={labelClass}>
                  Instituição *
                </label>
                <input
                  id={`edu-inst-${idx}`}
                  type="text"
                  required
                  value={edu.institution}
                  onChange={(e) => {
                    const next = [...content.education];
                    next[idx] = { ...edu, institution: e.target.value };
                    updateContent({ education: next });
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor={`edu-deg-${idx}`} className={labelClass}>
                  Curso / Grau *
                </label>
                <input
                  id={`edu-deg-${idx}`}
                  type="text"
                  required
                  value={edu.degree}
                  onChange={(e) => {
                    const next = [...content.education];
                    next[idx] = { ...edu, degree: e.target.value };
                    updateContent({ education: next });
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor={`edu-start-${idx}`} className={labelClass}>
                  Início *
                </label>
                <input
                  id={`edu-start-${idx}`}
                  type="text"
                  required
                  value={edu.startDate}
                  onChange={(e) => {
                    const next = [...content.education];
                    next[idx] = { ...edu, startDate: e.target.value };
                    updateContent({ education: next });
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor={`edu-end-${idx}`} className={labelClass}>
                  Conclusão (vazio = Atual)
                </label>
                <input
                  id={`edu-end-${idx}`}
                  type="text"
                  value={edu.endDate ?? ""}
                  onChange={(e) => {
                    const next = [...content.education];
                    next[idx] = { ...edu, endDate: optionalOrUndefined(e.target.value) };
                    updateContent({ education: next });
                  }}
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() =>
            updateContent({
              education: [
                ...content.education,
                {
                  id: `edu-${Date.now()}`,
                  institution: "",
                  degree: "",
                  startDate: "2021",
                  endDate: "2025",
                  highlights: [],
                },
              ],
            })
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-700 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-slate-800/60"
        >
          <Plus className="h-3.5 w-3.5" /> Adicionar formação
        </button>
      </fieldset>
    </div>
  );
}
