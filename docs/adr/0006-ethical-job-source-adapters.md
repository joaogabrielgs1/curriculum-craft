# ADR-0006: Descoberta de Vagas via Conectores de APIs Oficiais + Entrada Manual (sem Scraping)

- **Status:** Aceita
- **Data:** 2026-12-15

## Contexto
Plataformas populares como LinkedIn, Indeed e Glassdoor não oferecem APIs públicas abertas para busca automatizada de vagas e proíbem scraping em seus Termos de Uso, aplicando proteções anti-bot (Cloudflare, CAPTCHAs, bloqueio de IP/conta). Insistir em scraping quebraria o projeto frequentemente e violaria boas práticas legais e éticas.

## Decisão
Implementar a busca de vagas através do **Adapter Pattern (`JobSourceProvider`)**, normalizando todas as fontes para um contrato único `NormalizedJob` validado com Zod, suportando no MVP:
1. **Importação Manual (Texto / URL):** Permite trazer qualquer vaga de LinkedIn, Indeed, Glassdoor, Gupy ou páginas de carreira com 100% de confiabilidade e conformidade.
2. **Remotive API** *(gratuita, sem chave)*: Vagas remotas globais de tecnologia.
3. **Arbeitnow API** *(gratuita, sem chave)*: Vagas tech/remotas com boa cobertura internacional.
4. **Adzuna API** *(opcional via chave gratuita de desenvolvedor)*: Forte cobertura para vagas no **Brasil (`br`)** e exterior.

Todas as vagas passam por deduplicação local (`dedup_hash`) e validação de URL contra SSRF.

## Alternativas Consideradas
- **Scraping com Puppeteer/Playwright no LinkedIn/Indeed:** Frágil (quebra a cada mudança de DOM), sujeito a bloqueios/CAPTCHAs e contrário aos Termos de Uso das plataformas.
- **Serviços pagos de scraping/agregação obrigatórios:** Criaria barreira financeira para usuários rodando o app localmente.

## Consequências
### Positivas
- Integrações estáveis, éticas, gratuitas e 100% compatíveis com o modelo open source local-first.
- Adicionar novas fontes legítimas no futuro (ex.: APIs públicas de quadros ATS como Greenhouse, Lever ou Ashby) exige apenas implementar um novo adapter sem mexer no restante do sistema.

### Negativas / Trade-offs
- Vagas exclusivas de plataformas fechadas (como LinkedIn) exigem copiar/colar a descrição ou URL no MVP (mitigável no futuro via extensão de navegador acionada pelo próprio usuário).
