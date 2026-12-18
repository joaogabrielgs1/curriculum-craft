import type { ResumeContent, ResumeLanguage } from "@curriculum-craft/shared";
import { formatDateRange, getResumeSectionLabels } from "../labels.js";
import { escapeLatex, escapeLatexUrl, formatUrlDisplayLabel } from "../latex-escape.js";

export interface LatexTemplateInput {
  language: ResumeLanguage;
  content: ResumeContent;
}

export function renderLatexHeader(content: ResumeContent): string {
  const { contact } = content;
  const parts: string[] = [];

  if (contact.location) {
    parts.push(escapeLatex(contact.location));
  }
  if (contact.phone) {
    parts.push(escapeLatex(contact.phone));
  }
  parts.push(`\\href{mailto:${escapeLatexUrl(contact.email)}}{${escapeLatex(contact.email)}}`);

  if (contact.linkedin) {
    parts.push(
      `\\href{${escapeLatexUrl(contact.linkedin)}}{${escapeLatex(formatUrlDisplayLabel(contact.linkedin))}}`,
    );
  }
  if (contact.github) {
    parts.push(
      `\\href{${escapeLatexUrl(contact.github)}}{${escapeLatex(formatUrlDisplayLabel(contact.github))}}`,
    );
  }
  if (contact.portfolio) {
    parts.push(
      `\\href{${escapeLatexUrl(contact.portfolio)}}{${escapeLatex(formatUrlDisplayLabel(contact.portfolio))}}`,
    );
  }

  const joinedContact = parts.join("\n    {\\textbullet}\n    ");

  return [
    "% --- HEADER ---",
    "\\begin{center}",
    `    {\\LARGE \\textbf{${escapeLatex(contact.fullName)}}}`,
    "    \\\\[0.12cm]",
    `    ${joinedContact}`,
    "\\end{center}",
  ].join("\n");
}

function renderBullets(bullets: string[]): string {
  if (bullets.length === 0) return "";
  const items = bullets.map((bullet) => `        \\item ${escapeLatex(bullet)}`).join("\n");
  return `    \\begin{itemize}\n${items}\n    \\end{itemize}`;
}

export function renderLatexBodySections({ language, content }: LatexTemplateInput): string {
  const labels = getResumeSectionLabels(language);
  const sections: string[] = [];

  if (content.summary && content.summary.trim().length > 0) {
    sections.push(`\\section{${labels.summary}}\n${escapeLatex(content.summary.trim())}`);
  }

  if (content.experiences.length > 0) {
    const entries = content.experiences.map((exp) => {
      const dateRange = formatDateRange(exp.startDate, exp.endDate, exp.current, labels.present);
      const header = `    \\cventry{${escapeLatex(exp.company)}}{${escapeLatex(exp.location ?? "")}}{${escapeLatex(exp.role)}}{${escapeLatex(dateRange)}}`;
      const bullets = renderBullets(exp.bullets);
      return bullets ? `${header}\n${bullets}` : header;
    });
    sections.push(`\\section{${labels.experience}}\n${entries.join("\n\n")}`);
  }

  if (content.projects.length > 0) {
    const entries = content.projects.map((project) => {
      const rightTop = project.url
        ? `\\href{${escapeLatexUrl(project.url)}}{${escapeLatex(formatUrlDisplayLabel(project.url))}}`
        : "";
      const subtitle =
        project.technologies.length > 0
          ? `${labels.technologies}: ${project.technologies.join(", ")}`
          : (project.description ?? "");
      const header = `    \\cventry{${escapeLatex(project.name)}}{${rightTop}}{${escapeLatex(subtitle)}}{}`;

      const bulletLines: string[] = [];
      if (project.description && project.technologies.length > 0) {
        bulletLines.push(project.description);
      }
      bulletLines.push(...project.bullets);

      const bullets = renderBullets(bulletLines);
      return bullets ? `${header}\n${bullets}` : header;
    });
    sections.push(`\\section{${labels.projects}}\n${entries.join("\n\n")}`);
  }

  if (content.leadership.length > 0) {
    const entries = content.leadership.map((item) => {
      const dateRange = formatDateRange(
        item.startDate,
        item.endDate,
        !item.endDate,
        labels.present,
      );
      const header = `    \\cventry{${escapeLatex(item.organization)}}{${escapeLatex(item.location ?? "")}}{${escapeLatex(item.role)}}{${escapeLatex(dateRange)}}`;
      const bullets = renderBullets(item.bullets);
      return bullets ? `${header}\n${bullets}` : header;
    });
    sections.push(`\\section{${labels.leadership}}\n${entries.join("\n\n")}`);
  }

  if (content.skills.length > 0 || content.languages.length > 0) {
    const skillItems: string[] = content.skills.map(
      (group) =>
        `        \\item \\textbf{${escapeLatex(group.category)}:} ${group.items.map(escapeLatex).join(", ")}`,
    );
    if (content.languages.length > 0) {
      const langs = content.languages
        .map((lang) => `${escapeLatex(lang.name)} (${escapeLatex(lang.proficiency)})`)
        .join(", ");
      skillItems.push(`        \\item \\textbf{${labels.languages}:} ${langs}`);
    }
    sections.push(
      `\\section{${labels.skills}}\n    \\begin{itemize}\n${skillItems.join("\n")}\n    \\end{itemize}`,
    );
  }

  if (content.education.length > 0) {
    const entries = content.education.map((edu) => {
      const dateRange = formatDateRange(edu.startDate, edu.endDate, !edu.endDate, labels.present);
      const header = `    \\cventry{${escapeLatex(edu.institution)}}{${escapeLatex(edu.location ?? "")}}{${escapeLatex(edu.degree)}}{${escapeLatex(dateRange)}}`;
      const bullets = renderBullets(edu.highlights);
      return bullets ? `${header}\n${bullets}` : header;
    });
    sections.push(`\\section{${labels.education}}\n${entries.join("\n\n")}`);
  }

  if (content.certifications.length > 0) {
    const items = content.certifications.map((cert) => {
      const namePart = cert.credentialUrl
        ? `\\href{${escapeLatexUrl(cert.credentialUrl)}}{\\textbf{${escapeLatex(cert.name)}}}`
        : `\\textbf{${escapeLatex(cert.name)}}`;
      const datePart = cert.issueDate ? ` (${escapeLatex(cert.issueDate)})` : "";
      return `        \\item ${namePart} --- ${escapeLatex(cert.issuer)}${datePart}`;
    });
    sections.push(
      `\\section{${labels.certifications}}\n    \\begin{itemize}\n${items.join("\n")}\n    \\end{itemize}`,
    );
  }

  return sections.join("\n\n");
}
