import type { ResumeLanguage } from "@curriculum-craft/shared";

export interface ResumeSectionLabels {
  babelLanguage: "brazil" | "english";
  present: string;
  summary: string;
  experience: string;
  projects: string;
  leadership: string;
  skills: string;
  languages: string;
  education: string;
  certifications: string;
  technologies: string;
}

const LABELS: Record<ResumeLanguage, ResumeSectionLabels> = {
  "pt-BR": {
    babelLanguage: "brazil",
    present: "Atual",
    summary: "Resumo Profissional",
    experience: "Experiência",
    projects: "Projetos",
    leadership: "Atividades de Liderança",
    skills: "Habilidades",
    languages: "Idiomas",
    education: "Formação Acadêmica",
    certifications: "Certificações",
    technologies: "Tecnologias",
  },
  en: {
    babelLanguage: "english",
    present: "Present",
    summary: "Professional Summary",
    experience: "Experience",
    projects: "Projects",
    leadership: "Leadership Activities",
    skills: "Skills",
    languages: "Languages",
    education: "Education",
    certifications: "Certifications",
    technologies: "Technologies",
  },
};

export function getResumeSectionLabels(language: ResumeLanguage): ResumeSectionLabels {
  return LABELS[language];
}

export function formatDateRange(
  startDate: string,
  endDate: string | undefined,
  current: boolean,
  presentLabel: string,
): string {
  if (current || !endDate) {
    return `${startDate} - ${presentLabel}`;
  }
  return `${startDate} - ${endDate}`;
}
