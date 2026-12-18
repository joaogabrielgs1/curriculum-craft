import type { ResumeContent, ResumeLanguage } from "@curriculum-craft/shared";
import { formatDateRange, getResumeSectionLabels } from "./labels.js";
import { formatUrlDisplayLabel } from "./latex-escape.js";

export interface GenerateMarkdownInput {
  language: ResumeLanguage;
  content: ResumeContent;
}

export function generateResumeMarkdown({ language, content }: GenerateMarkdownInput): string {
  const labels = getResumeSectionLabels(language);
  const { contact } = content;
  const blocks: string[] = [];

  const contactParts: string[] = [];
  if (contact.location) contactParts.push(contact.location);
  if (contact.phone) contactParts.push(contact.phone);
  contactParts.push(`[${contact.email}](mailto:${contact.email})`);
  if (contact.linkedin) {
    contactParts.push(`[${formatUrlDisplayLabel(contact.linkedin)}](${contact.linkedin})`);
  }
  if (contact.github) {
    contactParts.push(`[${formatUrlDisplayLabel(contact.github)}](${contact.github})`);
  }
  if (contact.portfolio) {
    contactParts.push(`[${formatUrlDisplayLabel(contact.portfolio)}](${contact.portfolio})`);
  }

  blocks.push(`# ${contact.fullName}\n\n${contactParts.join(" • ")}`);

  if (content.summary && content.summary.trim().length > 0) {
    blocks.push(`## ${labels.summary}\n\n${content.summary.trim()}`);
  }

  if (content.experiences.length > 0) {
    const entries = content.experiences.map((exp) => {
      const range = formatDateRange(exp.startDate, exp.endDate, exp.current, labels.present);
      const locationPart = exp.location ? ` — ${exp.location}` : "";
      const header = `### ${exp.company}${locationPart}\n*${exp.role}* | *${range}*`;
      if (exp.bullets.length === 0) return header;
      return `${header}\n\n${exp.bullets.map((b) => `- ${b}`).join("\n")}`;
    });
    blocks.push(`## ${labels.experience}\n\n${entries.join("\n\n")}`);
  }

  if (content.projects.length > 0) {
    const entries = content.projects.map((project) => {
      const titleLine = project.url
        ? `### [${project.name}](${project.url})`
        : `### ${project.name}`;
      const techLine =
        project.technologies.length > 0
          ? `*${labels.technologies}: ${project.technologies.join(", ")}*`
          : undefined;
      const lines: string[] = [titleLine];
      if (techLine) lines.push(techLine);
      if (project.description) lines.push("", project.description);
      if (project.bullets.length > 0) {
        lines.push("", ...project.bullets.map((b) => `- ${b}`));
      }
      return lines.join("\n");
    });
    blocks.push(`## ${labels.projects}\n\n${entries.join("\n\n")}`);
  }

  if (content.leadership.length > 0) {
    const entries = content.leadership.map((item) => {
      const range = formatDateRange(item.startDate, item.endDate, !item.endDate, labels.present);
      const locationPart = item.location ? ` — ${item.location}` : "";
      const header = `### ${item.organization}${locationPart}\n*${item.role}* | *${range}*`;
      if (item.bullets.length === 0) return header;
      return `${header}\n\n${item.bullets.map((b) => `- ${b}`).join("\n")}`;
    });
    blocks.push(`## ${labels.leadership}\n\n${entries.join("\n\n")}`);
  }

  if (content.skills.length > 0 || content.languages.length > 0) {
    const items = content.skills.map(
      (group) => `- **${group.category}:** ${group.items.join(", ")}`,
    );
    if (content.languages.length > 0) {
      const langs = content.languages.map((l) => `${l.name} (${l.proficiency})`).join(", ");
      items.push(`- **${labels.languages}:** ${langs}`);
    }
    blocks.push(`## ${labels.skills}\n\n${items.join("\n")}`);
  }

  if (content.education.length > 0) {
    const entries = content.education.map((edu) => {
      const range = formatDateRange(edu.startDate, edu.endDate, !edu.endDate, labels.present);
      const locationPart = edu.location ? ` — ${edu.location}` : "";
      const header = `### ${edu.institution}${locationPart}\n*${edu.degree}* | *${range}*`;
      if (edu.highlights.length === 0) return header;
      return `${header}\n\n${edu.highlights.map((h) => `- ${h}`).join("\n")}`;
    });
    blocks.push(`## ${labels.education}\n\n${entries.join("\n\n")}`);
  }

  if (content.certifications.length > 0) {
    const items = content.certifications.map((cert) => {
      const namePart = cert.credentialUrl
        ? `[**${cert.name}**](${cert.credentialUrl})`
        : `**${cert.name}**`;
      const datePart = cert.issueDate ? ` (${cert.issueDate})` : "";
      return `- ${namePart} — ${cert.issuer}${datePart}`;
    });
    blocks.push(`## ${labels.certifications}\n\n${items.join("\n")}`);
  }

  return `${blocks.join("\n\n")}\n`;
}
