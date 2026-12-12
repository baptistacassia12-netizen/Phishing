// Gera relatorio/Relatorio_Phishing.docx  —  node relatorio/gerar_relatorio.js
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell,
  WidthType, ShadingType, BorderStyle, ImageRun, PageBreak, TableOfContents, Footer, Header,
  PageNumber, LevelFormat, TabStopType, LineRuleType,
} = require("docx");

const FIG = path.join(__dirname, "figuras");
const FONT = "Calibri";
const AZUL = "1F4E79";

// ---------------------------------------------------------------- helpers
function runs(texto, base = {}) {
  // **negrito**, *itálico*, `código`
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(texto))) {
    if (m.index > last) out.push(new TextRun({ text: texto.slice(last, m.index), ...base }));
    const s = m[0];
    if (s.startsWith("**")) out.push(new TextRun({ text: s.slice(2, -2), bold: true, ...base }));
    else if (s.startsWith("`")) out.push(new TextRun({ text: s.slice(1, -1), font: "Consolas", size: 20, ...base }));
    else out.push(new TextRun({ text: s.slice(1, -1), italics: true, ...base }));
    last = m.index + s.length;
  }
  if (last < texto.length) out.push(new TextRun({ text: texto.slice(last), ...base }));
  return out;
}
const P = (t, o = {}) => new Paragraph({ children: runs(t), alignment: AlignmentType.JUSTIFIED, ...o });
const H1 = (t, quebra = true) => new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: quebra, children: [new TextRun(t)] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const B = (t, nivel = 0) => new Paragraph({ numbering: { reference: "bul", level: nivel }, children: runs(t), alignment: AlignmentType.LEFT });
const N = (t, ref = "num") => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t) });
const quebra = () => new Paragraph({ children: [new PageBreak()] });

let nFig = 0, nTab = 0;
function figura(ficheiro, legenda, larguraPx = 600) {
  const buf = fs.readFileSync(path.join(FIG, ficheiro));
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  nFig++;
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60, line: 240, lineRule: LineRuleType.AUTO },
      children: [new ImageRun({ type: "png", data: buf, transformation: { width: larguraPx, height: Math.round(larguraPx * h / w) },
        altText: { title: legenda, description: legenda, name: ficheiro } })] }),
    new Paragraph({ style: "Legenda", children: runs(`**Figura ${nFig}** — ${legenda}`) }),
  ];
}

const borda = { style: BorderStyle.SINGLE, size: 4, color: "BFC7D0" };
const bordas = { top: borda, bottom: borda, left: borda, right: borda };
function tabela(legenda, cab, linhas, larguras, opts = {}) {
  nTab++;
  const total = larguras.reduce((a, b) => a + b, 0);
  const cel = (txt, i, head, shade) => new TableCell({
    borders: bordas, width: { size: larguras[i], type: WidthType.DXA },
    shading: head ? { fill: AZUL, type: ShadingType.CLEAR, color: "auto" } : shade ? { fill: shade, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 50, bottom: 50, left: 90, right: 90 },
    children: [new Paragraph({ alignment: (opts.num || []).includes(i) && !head ? AlignmentType.RIGHT : AlignmentType.LEFT,
      children: runs(String(txt), head ? { bold: true, color: "FFFFFF", size: 19 } : { size: 19 }) })],
  });
  return [
    new Paragraph({ style: "Legenda", keepNext: true, spacing: { before: 160, after: 60 }, children: runs(`**Tabela ${nTab}** — ${legenda}`) }),
    new Table({
      width: { size: total, type: WidthType.DXA }, columnWidths: larguras,
      rows: [
        new TableRow({ tableHeader: true, children: cab.map((c, i) => cel(c, i, true)) }),
        ...linhas.map((l, r) => new TableRow({ cantSplit: true, children: l.map((c, i) => cel(c, i, false,
          opts.sombra ? opts.sombra(l, r) : (r % 2 ? "F3F6F9" : undefined))) })),
      ],
    }),
    new Paragraph({ spacing: { after: 120 }, children: [] }),
  ];
}
const codigo = (linhas) => linhas.map((l, i) => new Paragraph({
  shading: { fill: "F3F4F6", type: ShadingType.CLEAR, color: "auto" }, spacing: { before: i ? 0 : 80, after: i === linhas.length - 1 ? 120 : 0, line: 250, lineRule: LineRuleType.AUTO },
  children: [new TextRun({ text: l || " ", font: "Consolas", size: 17 })] }));

// ---------------------------------------------------------------- dados
const AUTOR1 = "Lueji Covilhã — N.º 20241725";
const AUTOR2 = "[Nome do segundo autor] — N.º [_______]";

// ---------------------------------------------------------------- capa
const capa = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 600 }, children: [new TextRun({ text: "IADE – Universidade Europeia", size: 28, bold: true, color: AZUL })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Licenciatura em Engenharia Informática", size: 24 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1600 }, children: [new TextRun({ text: "Unidade Curricular de Segurança Informática", size: 24 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Phishing: o anzol escondido no teu email", size: 52, bold: true, color: AZUL })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200, after: 1800 }, children: [new TextRun({ text: "Como funciona, como se deteta e como não cair — com o desenvolvimento de um detetor heurístico de emails de phishing", size: 26, italics: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Trabalho final — Relatório técnico", size: 24, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 400 }, children: [new TextRun({ text: "Autores", size: 22, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: AUTOR1, size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: AUTOR2, size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 1400 }, children: [new TextRun({ text: "Ano letivo 2025/2026", size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Lisboa, dezembro de 2026", size: 22 })] }),
];

// ---------------------------------------------------------------- resumo
const resumo = [
  H1("Resumo"),
  P("O phishing é uma técnica de engenharia social em que o atacante se faz passar por uma entidade de confiança para levar a vítima a revelar credenciais, dados financeiros ou a executar software malicioso. Continua a ser uma das ameaças mais frequentes: em Portugal, o CERT.PT registou 3864 incidentes em 2025, cerca de metade dos quais relacionados com a exploração do fator humano através de phishing por email, SMS ou redes sociais."),
  P("Este trabalho tem dois objetivos. O primeiro é teórico: caracterizar o phishing, os seus tipos, as fases de um ataque, as técnicas usadas para falsificar mensagens e os controlos que permitem preveni-lo, detetá-lo e responder-lhe, relacionando ameaças, vulnerabilidades e controlos. O segundo é prático: desenvolver e avaliar um **detetor heurístico de emails de phishing** em Python, que analisa um email (.eml) ou um URL e explica os sinais encontrados através de uma pontuação de risco de 0 a 100."),
  P("O detetor foi avaliado num conjunto de 20 emails e 14 URLs fictícios, construídos para incluir casos fáceis e casos difíceis. Com o limiar de decisão de 50 pontos, obteve precisão de 1,00 e sensibilidade de 0,90 nos emails (um falso negativo e nenhum falso positivo). A experiência de ablação mostrou que nenhuma camada isolada deteta mais de 10% dos ataques, o que confirma, com dados, o princípio da defesa em profundidade. O falso negativo — um email enviado a partir de uma conta legítima comprometida — evidencia o limite das abordagens baseadas em regras e reforça o papel do utilizador e da autenticação multifator."),
  new Paragraph({ spacing: { before: 200 }, children: runs("**Palavras-chave:** phishing; engenharia social; SPF, DKIM e DMARC; deteção heurística; defesa em profundidade; segurança de email.") }),
  H1("Abstract"),
  new Paragraph({ alignment: AlignmentType.JUSTIFIED, children: [new TextRun({ text: "Phishing is a social engineering technique in which an attacker impersonates a trusted entity to trick the victim into disclosing credentials or financial data, or into running malicious software. It remains one of the most frequent threats: in Portugal, the national CSIRT (CERT.PT) recorded 3,864 incidents in 2025, roughly half of them linked to the exploitation of the human factor through phishing by email, SMS or social media.", italics: true })] }),
  new Paragraph({ alignment: AlignmentType.JUSTIFIED, children: [new TextRun({ text: "This work has two goals. The first is theoretical: to characterise phishing, its variants, the phases of an attack, the techniques used to forge messages, and the controls that prevent, detect and respond to it, linking threats, vulnerabilities and controls. The second is practical: to build and evaluate a heuristic phishing email detector in Python that analyses an email (.eml) or a URL and explains the warning signs it finds through a risk score from 0 to 100.", italics: true })] }),
  new Paragraph({ alignment: AlignmentType.JUSTIFIED, children: [new TextRun({ text: "The detector was evaluated on a fictional test set of 20 emails and 14 URLs that includes both easy and hard cases. With a decision threshold of 50, it achieved a precision of 1.00 and a recall of 0.90 on emails (one false negative, no false positives). An ablation experiment showed that no single layer detects more than 10% of the attacks, empirically supporting the defence-in-depth principle. The false negative, an email sent from a compromised legitimate account, exposes the limits of rule-based approaches and highlights the role of users and multi-factor authentication.", italics: true })] }),
  new Paragraph({ spacing: { before: 200 }, children: [new TextRun({ text: "Keywords: ", bold: true }), new TextRun({ text: "phishing; social engineering; SPF, DKIM and DMARC; heuristic detection; defence in depth; email security.", italics: true })] }),
];

const indice = [
  H1("Índice"),
  new TableOfContents("Índice", { hyperlink: true, headingStyleRange: "1-2" }),
  new Paragraph({ spacing: { before: 200 }, children: runs("*Nota: se o índice aparecer vazio, clique com o botão direito sobre ele e escolha \"Atualizar campo\" (no Word: Referências → Atualizar Índice).*") }),
];

// ---------------------------------------------------------------- 1. Introdução
const intro = [
  H1("1. Introdução"),
  H2("1.1 Contexto"),
  P("A maior parte dos ataques informáticos com sucesso não começa por uma falha técnica sofisticada, mas por uma mensagem. O **phishing** — o envio de mensagens que imitam uma entidade de confiança para enganar quem as recebe — explora a confiança, a pressa e a distração das pessoas, e por isso consegue contornar sistemas tecnicamente bem protegidos. O nome vem do inglês *fishing* (pescar): o atacante lança uma isca em massa e espera que alguém morda o anzol."),
  P("Os números confirmam a dimensão do problema. A nível mundial, o Anti-Phishing Working Group (APWG) registou 1 130 393 ataques de phishing no segundo trimestre de 2025, 892 494 no terceiro e 853 244 no quarto (APWG, 2025b, 2026). O relatório *Data Breach Investigations Report* da Verizon, que analisou 22 052 incidentes e 12 195 violações de dados confirmadas, concluiu que cerca de 60% das violações envolvem um elemento humano, como clicar num email de phishing ou visitar um site malicioso (Verizon, 2025)."),
  P("Em Portugal, a tendência é semelhante. Segundo o Centro Nacional de Cibersegurança (CNCS), o CERT.PT registou 3864 incidentes em 2025, mais 40% do que em 2024, e pelo menos cerca de metade resultou da exploração do fator humano através de phishing por email, SMS ou redes sociais, levando as vítimas a clicar em links falsos ou a introduzir dados (Sábado, 2026). Já no relatório de 2024, o CNCS identificava o phishing e o smishing entre as ciberameaças mais relevantes no país (CNCS, 2024). São frequentes as campanhas que imitam bancos, os correios, a Autoridade Tributária ou empresas de portagens, a pedir a \"atualização de dados\" ou o pagamento de pequenas taxas."),
  H2("1.2 Problema"),
  P("O problema de segurança abordado neste trabalho é a **receção e aceitação, por parte de um utilizador, de um email fraudulento que imita uma entidade legítima**, com o objetivo de roubar credenciais, dados financeiros ou instalar software malicioso. O problema tem três dimensões:"),
  B("**Técnica:** o protocolo de email (SMTP) foi desenhado sem autenticação do remetente, pelo que o campo \"De:\" pode ser falsificado; os mecanismos que corrigem esta falha (SPF, DKIM e DMARC) não estão universalmente adotados nem são suficientes contra domínios parecidos."),
  B("**Humana:** a mensagem é construída para provocar uma reação rápida (medo, urgência, curiosidade, recompensa) e reduzir a análise crítica."),
  B("**Organizacional:** os filtros automáticos raramente explicam ao utilizador *porquê* uma mensagem é suspeita, o que limita a aprendizagem e a confiança no sistema."),
  H2("1.3 Objetivos"),
  P("O **objetivo geral** é compreender o funcionamento do phishing e demonstrar, de forma experimental, como sinais técnicos e linguísticos podem ser usados para o detetar. Os **objetivos específicos** são:"),
  N("Caracterizar o phishing, os seus tipos e as fases de um ataque, com base em fontes técnicas e casos reais."),
  N("Explicar as técnicas de falsificação de emails e os mecanismos de autenticação do remetente (SPF, DKIM, DMARC)."),
  N("Relacionar ameaças, vulnerabilidades e controlos de prevenção, deteção e resposta."),
  N("Desenvolver um detetor heurístico de emails e URLs de phishing que explique os sinais encontrados."),
  N("Avaliar o detetor com uma metodologia de testes definida, analisando falsos positivos, falsos negativos e as limitações da abordagem."),
  H2("1.4 Estrutura do documento"),
  P("O capítulo 2 descreve a metodologia seguida, tanto na parte teórica como na prática. O capítulo 3 desenvolve o enquadramento teórico: conceitos, tipos de phishing, anatomia de um ataque, técnicas de falsificação, casos reais e medidas de proteção. O capítulo 4 apresenta a componente prática — a arquitetura, as decisões técnicas e as regras do detetor. O capítulo 5 apresenta e interpreta os resultados dos testes. O capítulo 6 discute as limitações e as propostas de melhoria e o capítulo 7 conclui o trabalho. Seguem-se a bibliografia e os anexos, com as instruções de utilização e excertos das evidências recolhidas."),
];

// ---------------------------------------------------------------- 2. Metodologia
const metodologia = [
  H1("2. Metodologia"),
  P("O trabalho seguiu uma abordagem em duas fases complementares: uma **revisão bibliográfica**, para construir o enquadramento teórico, e um **desenvolvimento experimental**, em que se implementou e testou uma ferramenta de deteção. A Tabela 1 resume as etapas."),
  ...tabela("Etapas do trabalho", ["Etapa", "Atividades", "Resultado"], [
    ["1. Revisão bibliográfica", "Consulta de relatórios (APWG, Verizon, CNCS, ENISA), normas técnicas (RFC) e literatura sobre engenharia social", "Capítulo 3"],
    ["2. Definição do problema e requisitos", "Delimitação do problema; escolha dos sinais de phishing a detetar", "Secções 1.2 e 4.1"],
    ["3. Construção do conjunto de teste", "Criação de 20 emails (.eml) e 14 URLs fictícios, rotulados, com casos fáceis e difíceis", "Secção 5.1"],
    ["4. Implementação", "Desenvolvimento do detetor em Python; testes unitários; comparação visual", "Capítulo 4"],
    ["5. Avaliação", "Execução automática, cálculo de métricas, variação do limiar, ablação por camada", "Capítulo 5"],
    ["6. Análise crítica", "Interpretação de erros, limitações e melhorias", "Capítulo 6"],
  ], [2300, 4870, 1900]),
  H2("2.1 Revisão bibliográfica"),
  P("Foram privilegiadas fontes primárias e institucionais: os relatórios trimestrais do APWG, o *Data Breach Investigations Report* da Verizon, os relatórios do Observatório de Cibersegurança do CNCS e as especificações técnicas do IETF que definem o formato do email (RFC 5322) e os mecanismos SPF (RFC 7208), DKIM (RFC 6376) e DMARC (RFC 7489). Para a dimensão humana, recorreu-se à literatura clássica sobre persuasão e engenharia social (Cialdini, 2006; Hadnagy, 2018). Os casos reais foram confirmados em mais do que uma fonte jornalística que cita documentos judiciais."),
  H2("2.2 Desenvolvimento experimental"),
  P("Optou-se por uma **demonstração defensiva**: em vez de construir ou enviar um ataque, desenvolveu-se uma ferramenta que analisa mensagens e aponta sinais de phishing. Esta escolha responde ao problema definido (ajudar a identificar emails fraudulentos), é eticamente segura e permite medir resultados de forma objetiva."),
  P("Por razões éticas e legais, **todas as entidades, pessoas, domínios e endereços usados nas amostras são fictícios** (por exemplo, \"Banco Aurora\" ou \"Expresso Postal\") e nenhum email foi enviado a ninguém: as amostras existem apenas como ficheiros de teste."),
  H2("2.3 Metodologia de testes"),
  P("Os testes foram desenhados para responder a três perguntas: (1) o detetor distingue emails legítimos de phishing? (2) qual o melhor limiar de decisão? (3) qual o contributo de cada camada de análise? Para isso:"),
  B("Construiu-se um conjunto **equilibrado** de 10 emails legítimos e 10 de phishing, e 14 URLs (6 legítimos, 8 maliciosos), cada um rotulado com a classe real. Incluíram-se de propósito **casos difíceis** — emails legítimos com urgência, links encurtados ou anexos comprimidos, e um phishing enviado a partir de uma conta legítima comprometida — para provocar e analisar erros."),
  B("Usaram-se as métricas habituais em classificação binária, considerando \"phishing\" a classe positiva: verdadeiros positivos (VP), falsos positivos (FP), falsos negativos (FN), verdadeiros negativos (VN), **precisão** = VP/(VP+FP), **sensibilidade** (*recall*) = VP/(VP+FN), **F1** (média harmónica das duas) e **exatidão**."),
  B("Repetiu-se a avaliação para vários limiares (10 a 80) e fez-se uma **ablação**: recalcular os resultados retirando uma camada de cada vez e mantendo apenas uma camada de cada vez."),
  B("Todos os resultados são gerados automaticamente pelo script `avaliar.py`, que guarda um registo (log) em formato JSON Lines de cada análise, tabelas CSV, métricas e gráficos, para que a experiência seja **reprodutível**."),
  B("A correção das funções individuais foi verificada com 15 **testes unitários** (`test_detetor.py`), todos aprovados."),
];

// ---------------------------------------------------------------- 3. Desenvolvimento
const desenvolvimento = [
  H1("3. Desenvolvimento — enquadramento teórico"),
  H2("3.1 O que é o phishing"),
  P("O phishing é uma técnica de **engenharia social** — a manipulação psicológica de pessoas para que realizem ações ou divulguem informação — em que o atacante se faz passar por uma entidade de confiança, como um banco, uma empresa de entregas, um serviço online, um colega ou um superior hierárquico. Ao contrário de um ataque que explora uma vulnerabilidade de software, o phishing explora uma vulnerabilidade humana: a tendência para confiar em mensagens com aspeto oficial e para agir depressa quando há pressão."),
  P("Os objetivos mais habituais são:"),
  B("obter **credenciais de acesso** (utilizador e palavra-passe, códigos de autenticação);"),
  B("obter **dados bancários e de cartões** ou levar a vítima a fazer pagamentos e transferências;"),
  B("recolher **dados pessoais** para fraude de identidade;"),
  B("levar a vítima a **instalar software malicioso** (*malware*, *ransomware*, *infostealers*) através de anexos ou links."),
  H3("Os gatilhos psicológicos"),
  P("As mensagens de phishing apoiam-se em princípios de persuasão bem estudados (Cialdini, 2006). A **autoridade** leva a obedecer a quem parece ter poder (o banco, a polícia, o diretor). A **urgência e a escassez** (\"tem 24 horas\", \"último aviso\") reduzem o tempo de reflexão. O **medo** (\"conta bloqueada\", \"multa\") e a **recompensa** (\"ganhou um prémio\") provocam reações emocionais. A **familiaridade** — logótipos, linguagem e formatos conhecidos — baixa as defesas. Reconhecer estes gatilhos é a base da formação dos utilizadores."),
  H2("3.2 Tipos de phishing"),
  ...tabela("Principais tipos de phishing", ["Tipo", "Descrição", "Exemplo"], [
    ["Phishing por email (em massa)", "Mensagens genéricas enviadas a milhares de destinatários, imitando entidades conhecidas", "\"Caro cliente, a sua conta será bloqueada\""],
    ["Spear phishing", "Ataque dirigido a uma pessoa ou organização, com informação personalizada recolhida previamente", "Email ao aluno com o nome do professor e da unidade curricular"],
    ["Whaling", "Spear phishing dirigido a gestores e cargos de topo", "Falsa notificação judicial ao administrador"],
    ["BEC (Business Email Compromise)", "O atacante imita um fornecedor ou um superior para obter transferências, muitas vezes sem links nem anexos", "\"Processe hoje esta transferência para o novo IBAN\""],
    ["Clone phishing", "Cópia de um email legítimo recebido antes, com o link ou o anexo substituído", "Reenvio de uma fatura real com anexo malicioso"],
    ["Smishing", "Phishing por SMS", "\"Encomenda retida, pague 1,99 €\""],
    ["Vishing", "Phishing por chamada telefónica, por vezes com voz sintetizada", "Falso técnico do banco a pedir o código recebido"],
    ["Quishing", "Phishing através de códigos QR, que escondem o URL de destino", "Cartaz ou email com QR para \"validar a conta\""],
  ], [2100, 4170, 2800]),
  H2("3.3 Anatomia de um ataque"),
  P("Um ataque de phishing típico segue cinco fases. A Figura 1 apresenta-as, juntamente com o controlo de segurança que pode interromper o ataque em cada uma — o que mostra que a defesa não depende de um único ponto."),
  ...figura("fig_fases.png", "As cinco fases de um ataque de phishing e os controlos que as podem interromper"),
  N("**Preparação:** o atacante escolhe a entidade a imitar, regista um domínio parecido com o oficial e copia o aspeto das suas mensagens e do seu site.", "fases"),
  N("**Envio:** a mensagem é enviada em massa ou dirigida a uma vítima concreta, por email, SMS, redes sociais ou telefone.", "fases"),
  N("**Isca:** o texto cria urgência, medo ou expectativa de recompensa e pede uma ação — clicar num link, abrir um anexo, responder ou pagar.", "fases"),
  N("**Captura:** o link leva a uma página falsa, quase igual à verdadeira, onde a vítima introduz os dados, que passam para o atacante; ou o anexo instala software malicioso.", "fases"),
  N("**Exploração:** o atacante usa os dados para aceder a contas, fazer pagamentos, vender a informação ou avançar para outros sistemas da organização.", "fases"),
  H2("3.4 Como um email é falsificado"),
  H3("O protocolo de email não autentica o remetente"),
  P("O formato das mensagens de email está definido no RFC 5322 (Resnick, 2008). O campo \"De:\" (*From*) é apenas texto escrito por quem envia, tal como o **nome apresentado** (*display name*). Um atacante pode escrever \"Banco Aurora\" como nome, usando um endereço que nada tem a ver com o banco — e muitos programas de email mostram apenas o nome. Também pode definir um campo **Reply-To** diferente, para que as respostas sigam para uma caixa controlada por ele, técnica comum na fraude BEC."),
  H3("SPF, DKIM e DMARC"),
  P("Para corrigir esta falha, foram criados três mecanismos complementares, publicados pelo dono do domínio no DNS e verificados pelo servidor que recebe a mensagem:"),
  ...tabela("Mecanismos de autenticação do remetente", ["Mecanismo", "O que verifica", "Limitação"], [
    ["SPF (RFC 7208)", "Se o servidor que enviou a mensagem está autorizado a enviar em nome do domínio", "Verifica o remetente técnico (envelope), não o \"De:\" que o utilizador vê; falha em reencaminhamentos"],
    ["DKIM (RFC 6376)", "Uma assinatura criptográfica que prova que a mensagem não foi alterada e foi assinada pelo domínio", "Não diz se o domínio é de confiança — um atacante pode assinar o seu próprio domínio falso"],
    ["DMARC (RFC 7489)", "Se o domínio do \"De:\" está alinhado com SPF ou DKIM, e o que fazer se falhar (none, quarantine, reject)", "Só protege o domínio exato; não impede domínios parecidos (bancoaurora-alertas.xyz)"],
  ], [1800, 3700, 3570]),
  P("O resultado destas verificações é registado pelo servidor recetor no cabeçalho **Authentication-Results** da mensagem, que pode ser consultado no programa de email (\"Mostrar original\") e que o detetor deste trabalho analisa. A conclusão importante é que estes mecanismos impedem a falsificação **exata** de um domínio, mas não protegem contra domínios **parecidos** — por isso continuam a ser necessárias outras camadas."),
  H3("Domínios parecidos, homóglifos e punycode"),
  P("Como não consegue usar o domínio verdadeiro, o atacante regista um semelhante: com a marca e uma palavra extra (`bancoaurora-seguranca.xyz`), com hífenes (`expresso-postal.top`), com erros tipográficos ou troca de caracteres parecidos — os **homóglifos**, como o algarismo 0 no lugar da letra o (`bancoaur0ra.pt`). Os nomes de domínio internacionalizados permitem ainda usar letras de outros alfabetos visualmente idênticas às latinas; internamente são codificados em **punycode** (RFC 3492), com o prefixo `xn--`. Outra técnica é colocar a marca num subdomínio: em `bancoaurora.pt.login.verifica-conta.info`, o domínio verdadeiro é `verifica-conta.info`."),
  H3("Links e anexos enganadores"),
  P("Num email em HTML, o texto visível de um link e o seu destino real (atributo *href*) são independentes: o texto pode mostrar `https://www.bancoaurora.pt` e o link levar a outro sítio. Outras técnicas são os URLs com endereço IP, com o carácter \"@\" (o navegador ignora tudo o que está antes dele), os encurtadores de links e os códigos QR, que escondem o destino. Nos anexos, são comuns as **extensões duplas** (`fatura.pdf.html`, `fatura.pdf.exe`), os ficheiros HTML que abrem formulários falsos localmente e os documentos com macros (`.docm`, `.xlsm`)."),
  H2("3.5 Casos reais"),
  H3("Google e Facebook (2013–2015): fraude BEC de mais de 100 milhões de dólares"),
  P("Entre 2013 e 2015, o lituano Evaldas Rimasauskas e cúmplices registaram na Letónia uma empresa com o mesmo nome da Quanta Computer, um fabricante de hardware taiwanês com quem a Google e o Facebook trabalhavam. Através de emails de phishing e faturas falsificadas, convenceram funcionários das duas empresas a transferir fundos para contas controladas pelos burlões: o Facebook transferiu quase 100 milhões de dólares e a Google mais de 23 milhões (SecurityWeek, 2019; NPR, 2019). Rimasauskas declarou-se culpado de fraude e foi condenado em 2019 a cinco anos de prisão, com perda de cerca de 49,7 milhões de dólares. O caso mostra que o phishing funciona mesmo contra as empresas tecnologicamente mais avançadas, porque explora processos e confiança, não falhas de software."),
  H3("Campanhas em Portugal"),
  P("Em Portugal, são recorrentes as campanhas por email e SMS em nome de bancos, dos CTT, da Autoridade Tributária e de serviços de portagens, que pedem a atualização de dados, o pagamento de taxas de baixo valor ou a validação de códigos. O CNCS publica alertas regulares sobre estas campanhas e, nos seus relatórios anuais, destaca o phishing, o smishing e a engenharia social entre as principais ameaças no ciberespaço nacional (CNCS, 2024). O aumento de 40% nos incidentes registados pelo CERT.PT em 2025, com cerca de metade ligados ao fator humano, confirma que o problema continua a crescer (Sábado, 2026)."),
  H2("3.6 Ameaças, vulnerabilidades e controlos"),
  P("A Tabela 4 relaciona as principais técnicas de phishing com a vulnerabilidade que exploram e com os controlos que as mitigam, indicando também se o detetor desenvolvido neste trabalho cobre cada técnica."),
  ...tabela("Relação entre ameaças, vulnerabilidades e controlos", ["Ameaça / técnica", "Vulnerabilidade explorada", "Controlos", "Detetor"], [
    ["Falsificação do domínio exato", "SMTP sem autenticação do remetente", "SPF, DKIM e DMARC com política reject", "Sim"],
    ["Nome apresentado falso", "O utilizador confia no nome e não lê o endereço", "Mostrar o endereço completo; formação", "Sim"],
    ["Domínio parecido / homóglifo", "Semelhança visual; DMARC não cobre outros domínios", "Monitorização de registos de domínios; filtros", "Sim"],
    ["Link com destino escondido", "O texto do link é independente do destino", "Reescrita e verificação de URLs; verificar antes de clicar", "Sim"],
    ["Anexo malicioso", "Execução de ficheiros sem verificação", "Bloqueio de extensões; sandbox; antivírus", "Sim"],
    ["Urgência e pedido de dados", "Pressão psicológica; falta de procedimento", "Formação; política \"nunca pedimos dados por email\"", "Sim"],
    ["Fraude BEC / Reply-To", "Processos de pagamento sem dupla verificação", "Confirmação por outro canal; dupla aprovação", "Parcial"],
    ["Conta legítima comprometida", "Credenciais roubadas sem segundo fator", "MFA; deteção de acessos anómalos", "Não"],
    ["Roubo de credenciais (página falsa)", "Palavra-passe reutilizável", "MFA resistente a phishing (FIDO2); gestor de palavras-passe", "Não (fora do âmbito)"],
  ], [2150, 2400, 3150, 1370]),
  H2("3.7 Como identificar uma mensagem de phishing"),
  B("O **endereço do remetente** é estranho ou ligeiramente diferente do oficial, mesmo que o nome apresentado pareça correto."),
  B("A mensagem cria **urgência ou ameaça** (\"tem 24 horas\", \"último aviso\") ou promete uma **recompensa** inesperada."),
  B("Usa uma **saudação genérica** (\"Caro cliente\") em vez do nome."),
  B("**Pede dados sensíveis** — palavra-passe, PIN, código recebido por SMS, dados do cartão — que entidades legítimas não pedem por email."),
  B("Ao passar o rato por cima, o **link aponta para um endereço diferente** do apresentado, ou usa um IP, um encurtador ou um domínio pouco habitual."),
  B("Inclui **anexos inesperados**, sobretudo com extensões duplas ou executáveis."),
  B("Contém erros de escrita ou de tradução — embora, com ferramentas de inteligência artificial, este sinal seja cada vez menos fiável."),
  H2("3.8 Como se proteger: defesa em profundidade"),
  P("Nenhuma medida isolada elimina o phishing. A abordagem recomendada é a **defesa em profundidade**: várias camadas independentes, de modo que, se uma falhar, outra possa travar o ataque (Figura 2)."),
  ...figura("fig_camadas.png", "Camadas de defesa contra phishing; a camada 3 corresponde ao detetor desenvolvido"),
  P("**No plano individual:** aceder aos sites escrevendo o endereço no navegador em vez de clicar em links; ativar a autenticação de dois fatores (2FA/MFA) nas contas importantes; usar palavras-passe diferentes com um gestor de palavras-passe (que não preenche credenciais num domínio falso); manter o sistema, o navegador e o antivírus atualizados; e desconfiar de mensagens inesperadas, mesmo de contactos conhecidos."),
  P("**No plano organizacional:** publicar SPF, DKIM e DMARC com política restritiva; usar gateways de email com filtragem, análise de anexos e verificação de URLs; formar e testar regularmente os colaboradores; definir procedimentos de dupla verificação para pagamentos e alterações de IBAN; e disponibilizar um canal simples para reportar mensagens suspeitas."),
  H2("3.9 O que fazer se caiu num ataque"),
  N("Alterar imediatamente a palavra-passe da conta afetada e de outras onde seja igual.", "resp"),
  N("Contactar o banco, se foram partilhados dados financeiros, para bloquear cartões e contas.", "resp"),
  N("Ativar a autenticação de dois fatores, se ainda não estiver ativa, e terminar sessões abertas.", "resp"),
  N("Fazer uma verificação de segurança ao dispositivo, sobretudo se foi aberto um anexo.", "resp"),
  N("Reportar o incidente ao CNCS/CERT.PT, à entidade imitada e, se houver prejuízo, às autoridades (Polícia Judiciária).", "resp"),
];

// ---------------------------------------------------------------- 4. Componente prática
const pratica = [
  H1("4. Componente prática: detetor heurístico de phishing"),
  H2("4.1 Objetivo e requisitos"),
  P("A componente prática consiste numa ferramenta de linha de comandos, escrita em Python, que **analisa um email no formato .eml ou um URL isolado e indica os sinais de phishing encontrados**, com uma pontuação de risco de 0 a 100 e um nível (BAIXO, MÉDIO ou ALTO). O código, as amostras, os testes e os resultados estão no repositório Git do projeto (Anexo A). Os requisitos definidos foram:"),
  B("**Explicabilidade:** cada decisão tem de ser justificada com os sinais e as evidências que a originaram, para que o utilizador aprenda com ela."),
  B("**Segurança da própria ferramenta:** não abrir links, não descarregar conteúdo, não executar anexos e não precisar de acesso à rede."),
  B("**Portabilidade:** usar apenas a biblioteca-padrão do Python 3.9+, sem dependências externas."),
  B("**Avaliação reprodutível:** produzir evidências (logs, tabelas, métricas e gráficos) de forma automática."),
  H2("4.2 Arquitetura"),
  P("O detetor está organizado em camadas independentes, cada uma responsável por um tipo de sinal (Figura 3). Cada camada produz sinais com um peso; o motor de pontuação soma os pesos — contando cada tipo de sinal uma única vez — e limita o resultado a 100."),
  ...figura("fig_arquitetura.png", "Arquitetura do detetor: entrada, camadas de análise, motor de pontuação e saídas"),
  B("**① Cabeçalhos e autenticação:** lê o cabeçalho *Authentication-Results* (SPF, DKIM, DMARC), compara o nome apresentado com o domínio do remetente e verifica se o *Reply-To* desvia as respostas para outro domínio."),
  B("**② Domínios:** compara cada domínio com a lista de domínios legítimos de referência, detetando a marca contida noutro domínio, erros tipográficos (distância de Levenshtein ≤ 2), homóglifos (0→o, 1→l, rn→m), hífenes e a marca usada como subdomínio."),
  B("**③ Links/URLs:** extrai os links do HTML (texto visível e *href*) e do texto simples, e verifica IP, punycode, \"@\", encurtadores, domínios de topo pouco habituais, ausência de HTTPS, excesso de subdomínios e diferença entre o texto do link e o destino."),
  B("**④ Conteúdo e anexos:** procura, com expressões regulares em português e inglês, linguagem de urgência, pedidos de dados sensíveis e saudações genéricas, e verifica as extensões dos anexos, incluindo extensões duplas."),
  B("**⑤ Motor de pontuação e saída:** classifica o risco e apresenta o resultado no terminal (com cores) ou em JSON."),
  H2("4.3 Tecnologias e decisões técnicas"),
  ...tabela("Decisões técnicas e respetiva justificação", ["Decisão", "Justificação"], [
    ["Python 3 apenas com a biblioteca-padrão (`email`, `html.parser`, `urllib`, `ipaddress`, `re`)", "O módulo `email` interpreta corretamente o formato RFC 5322 e mensagens multipart; não há dependências a instalar nem a manter."],
    ["Abordagem heurística (regras com pesos) em vez de aprendizagem automática", "É explicável — cada ponto tem uma razão —, não precisa de milhares de emails reais para treino e é adequada a um conjunto de teste pequeno. A desvantagem (regras fixas) é discutida no capítulo 6."],
    ["Análise estática, sem acesso à rede", "Aplica o princípio do menor privilégio: a ferramenta nunca visita o site do atacante nem executa conteúdo, eliminando o risco de infeção durante a análise."],
    ["Cada tipo de sinal conta uma só vez", "Evita que um email com dez links iguais seja penalizado dez vezes e torna a pontuação comparável entre emails."],
    ["Limiares 25 (MÉDIO) e 50 (ALTO)", "O nível MÉDIO funciona como zona de revisão humana; o limiar 50 foi validado experimentalmente como o de melhor equilíbrio (secção 5.3)."],
    ["Lista de domínios de referência configurável", "Permite adaptar a ferramenta a cada organização (o seu banco, a sua universidade, os seus fornecedores)."],
  ], [3600, 5470]),
  H2("4.4 Regras e pesos"),
  P("A Tabela 6 apresenta os 16 sinais implementados e o respetivo peso. Os pesos mais altos (20–25) foram atribuídos aos sinais técnicos mais fortes e difíceis de justificar num email legítimo — falha de autenticação, domínio que imita outro, anexo perigoso. Os pesos baixos (5–10) foram dados a sinais que também aparecem em mensagens legítimas, como a urgência ou a falta de HTTPS, para que, sozinhos, não provoquem um alerta."),
  ...tabela("Sinais detetados e respetivos pesos", ["Código", "Camada", "Descrição", "Peso"], [
    ["autenticacao_falhou", "①", "SPF, DKIM ou DMARC com resultado fail, softfail ou none", "25"],
    ["dominio_semelhante", "②", "Domínio que imita um domínio legítimo de referência", "25"],
    ["anexo_perigoso", "④", "Anexo com extensão perigosa ou extensão dupla", "25"],
    ["nome_vs_dominio", "①", "O nome apresentado indica uma marca, mas o domínio é outro", "20"],
    ["link_texto_diferente", "③", "O texto do link mostra um domínio e o destino é outro", "20"],
    ["url_ip", "③", "Link para um endereço IP em vez de um nome", "20"],
    ["reply_to_diferente", "①", "Respostas desviadas para outro domínio", "15"],
    ["url_punycode", "③", "Domínio em punycode (xn--)", "15"],
    ["url_arroba", "③", "URL com \"@\"", "15"],
    ["pedido_dados", "④", "Pede palavra-passe, PIN, código, cartão, IBAN, etc.", "15"],
    ["url_encurtador", "③", "Link encurtado (bit.ly, etc.)", "10"],
    ["url_tld_suspeito", "③", "Domínio de topo pouco habitual (.xyz, .top, .click…)", "10"],
    ["url_subdominios", "③", "Quatro ou mais pontos no nome do servidor", "10"],
    ["urgencia", "④", "Linguagem de urgência ou ameaça", "10"],
    ["url_sem_https", "③", "Ligação sem HTTPS", "5"],
    ["saudacao_generica", "④", "\"Caro cliente\", \"Estimado cliente\"…", "5"],
  ], [2300, 900, 5070, 800], { num: [3] }),
  H2("4.5 Princípios de segurança aplicados"),
  B("**Defesa em profundidade:** quatro camadas de análise independentes; a experiência de ablação (secção 5.5) demonstra que nenhuma é suficiente sozinha."),
  B("**Menor privilégio:** a ferramenta só precisa de permissão de leitura sobre o ficheiro; não usa a rede, não escreve fora da pasta de resultados e não executa conteúdo."),
  B("**Falhar de forma segura:** URLs mal formados ou partes da mensagem que não podem ser descodificadas são ignorados sem interromper a análise."),
  B("**Autenticação:** a verificação de SPF, DKIM e DMARC é tratada como o sinal com mais peso, por ser a única prova técnica da origem da mensagem."),
  B("**Ética e privacidade:** só foram usados dados fictícios e nenhum email foi enviado."),
  H2("4.6 Comparação visual: email legítimo e email de phishing"),
  P("Para tornar visíveis as diferenças que o detetor procura, construiu-se uma página que mostra, lado a lado, um email legítimo e um email de phishing da mesma entidade fictícia, com cada sinal numerado e associado à regra correspondente (Figura 4). O email legítimo obteve 0 pontos; o de phishing obteve 100, com nove sinais."),
  ...figura("fig_comparacao.png", "Email legítimo (L01) e email de phishing (P01) lado a lado, com os sinais assinalados", 560),
  H2("4.7 Utilização"),
  P("O detetor é executado na linha de comandos. O exemplo seguinte analisa o email de phishing P01 (saída resumida):"),
  ...codigo([
    "$ python detetor_phishing.py amostras/P01_banco_conta_bloqueada.eml",
    "=== P01_banco_conta_bloqueada.eml ===",
    "Risco: ALTO  (pontuação 100/100)",
    "  [+25] Falha na autenticação do remetente (SPF/DKIM/DMARC)",
    "         ↳ spf=fail, dkim=none, dmarc=fail",
    "  [+25] Remetente usa 'bancoaurora-alertas.xyz', semelhante a 'bancoaurora.pt'",
    "  [+20] Nome 'Banco Aurora' não corresponde ao domínio 'bancoaurora-alertas.xyz'",
    "  [+20] O texto do link mostra um endereço e o destino é outro",
    "         ↳ mostra 'www.bancoaurora.pt' → leva a 'bancoaurora-verificacao.xyz'",
    "  [+15] Pede dados sensíveis ou credenciais  ↳ confirme os seus dados",
    "  [+10] Linguagem de urgência ou ameaça      ↳ 24 horas",
    "  ...",
  ]),
  P("Também é possível analisar um URL (`--url`), vários ficheiros de uma vez e obter a saída em JSON (`--json`) para integração com outras ferramentas."),
];

// ---------------------------------------------------------------- 5. Resultados
const L = (a, c, p, n, s) => [a, c, p, n, s];
const resultados = [
  H1("5. Resultados"),
  H2("5.1 Conjunto de teste"),
  P("A Tabela 7 descreve os 20 emails de teste. Os casos assinalados como difíceis foram incluídos para pôr à prova o detetor e produzir erros que possam ser analisados."),
  ...tabela("Composição do conjunto de teste de emails", ["Amostra", "Classe", "Descrição / técnica", "Dificuldade"], [
    ["L01", "Legítimo", "Extrato bancário, sem links", "Fácil"],
    ["L02", "Legítimo", "Seguimento de encomenda com link oficial", "Fácil"],
    ["L03", "Legítimo", "Partilha de ficheiro na nuvem", "Fácil"],
    ["L04", "Legítimo", "Universidade: \"URGENTE\", prazo de 48 h, pede início de sessão", "Difícil"],
    ["L05", "Legítimo", "Promoção com link encurtado e \"expira hoje\"", "Difícil"],
    ["L06", "Legítimo", "Alerta real de novo início de sessão", "Média"],
    ["L07", "Legítimo", "Colega envia o trabalho em .zip", "Difícil"],
    ["L08", "Legítimo", "Newsletter com Reply-To de plataforma de marketing", "Média"],
    ["L09", "Legítimo", "Redefinição de palavra-passe pedida pelo próprio", "Média"],
    ["L10", "Legítimo", "Mensagem pessoal em texto simples", "Fácil"],
    ["P01", "Phishing", "Banco: conta bloqueada; link com destino escondido", "Fácil"],
    ["P02", "Phishing", "Correios: taxa de 1,99 € com link encurtado", "Fácil"],
    ["P03", "Phishing", "Partilha falsa com link para endereço IP", "Fácil"],
    ["P04", "Phishing", "Fatura com anexo .pdf.html (extensão dupla)", "Média"],
    ["P05", "Phishing", "Domínio com homóglifo (bancoaur0ra.pt)", "Média"],
    ["P06", "Phishing", "Remetente falsificado + link em punycode", "Média"],
    ["P07", "Phishing", "Fraude BEC: transferência urgente, sem links", "Média"],
    ["P08", "Phishing", "Conta legítima comprometida, texto bem escrito", "Difícil"],
    ["P09", "Phishing", "Prémio falso de 500 € a pedir o cartão", "Fácil"],
    ["P10", "Phishing", "Marca escondida em subdomínios", "Média"],
  ], [1100, 1300, 5170, 1500]),
  H2("5.2 Resultados por email"),
  ...tabela("Pontuação e nível atribuídos a cada email (decisão: phishing se pontuação ≥ 50)", ["Amostra", "Classe real", "Pontuação", "Nível", "Resultado"], [
    L("L01", "Legítimo", "0", "BAIXO", "VN"), L("L02", "Legítimo", "0", "BAIXO", "VN"), L("L03", "Legítimo", "0", "BAIXO", "VN"),
    L("L04", "Legítimo", "25", "MÉDIO", "VN (revisão)"), L("L05", "Legítimo", "20", "BAIXO", "VN"), L("L06", "Legítimo", "0", "BAIXO", "VN"),
    L("L07", "Legítimo", "25", "MÉDIO", "VN (revisão)"), L("L08", "Legítimo", "15", "BAIXO", "VN"), L("L09", "Legítimo", "15", "BAIXO", "VN"),
    L("L10", "Legítimo", "0", "BAIXO", "VN"),
    L("P01", "Phishing", "100", "ALTO", "VP"), L("P02", "Phishing", "95", "ALTO", "VP"), L("P03", "Phishing", "100", "ALTO", "VP"),
    L("P04", "Phishing", "100", "ALTO", "VP"), L("P05", "Phishing", "90", "ALTO", "VP"), L("P06", "Phishing", "80", "ALTO", "VP"),
    L("P07", "Phishing", "100", "ALTO", "VP"), L("P08", "Phishing", "15", "BAIXO", "**FN**"), L("P09", "Phishing", "100", "ALTO", "VP"),
    L("P10", "Phishing", "100", "ALTO", "VP"),
  ], [1500, 1900, 1700, 1700, 2270], { num: [2], sombra: (l) => l[4].includes("FN") ? "FDECEA" : l[4].includes("revisão") ? "FFF4D6" : undefined }),
  ...figura("grafico_pontuacoes.png", "Pontuação de cada email face aos limiares MÉDIO (25) e ALTO (50)"),
  P("A separação entre as duas classes é clara: os nove emails de phishing detetados têm entre 80 e 100 pontos e nenhum email legítimo ultrapassa os 25. Entre os dois grupos há um intervalo vazio de 25 a 80 pontos, o que indica que a decisão é robusta a pequenas alterações dos pesos."),
  H2("5.3 Métricas e escolha do limiar"),
  ...tabela("Métricas de classificação dos emails para diferentes limiares", ["Limiar", "VP", "FP", "FN", "VN", "Precisão", "Sensibilidade", "F1"], [
    ["10", "10", "5", "0", "5", "0,67", "1,00", "0,80"],
    ["20", "9", "3", "1", "7", "0,75", "0,90", "0,82"],
    ["25", "9", "2", "1", "8", "0,82", "0,90", "0,86"],
    ["30 – 80", "9", "0", "1", "10", "1,00", "0,90", "0,95"],
  ], [1300, 900, 900, 900, 900, 1390, 1490, 1290], { num: [1, 2, 3, 4, 5, 6, 7] }),
  ...figura("grafico_limiares.png", "Precisão, sensibilidade e F1 em função do limiar de decisão", 500),
  P("Com limiares baixos (10–15), o detetor apanha todos os ataques (sensibilidade 1,00), mas classifica como phishing cinco emails legítimos — demasiados falsos alarmes para um utilizador. A partir de 30, os falsos positivos desaparecem e a sensibilidade estabiliza em 0,90. Escolheu-se o **limiar de 50** porque se situa no meio do intervalo estável (30–80), deixando margem de segurança para os dois lados, e porque o nível MÉDIO (25–49) continua a sinalizar mensagens para revisão humana sem as bloquear. **Exatidão final: 95% (19 de 20 emails corretamente classificados).**"),
  H2("5.4 Resultados com URLs isolados"),
  P("Na análise de URLs isolados, sem o contexto do email (remetente, autenticação, texto), há menos sinais disponíveis e as pontuações são mais baixas. Com o limiar de 15, o detetor identificou 7 dos 8 URLs maliciosos sem nenhum falso positivo (precisão 1,00, sensibilidade 0,88). O URL não detetado (`docs-partilhados.example.net`) não tem qualquer característica técnica suspeita, o que mostra que só uma lista de reputação ou a análise do conteúdo da página o poderiam travar."),
  P("Esta fase de testes revelou também **dois defeitos** na primeira versão do detetor: não reconhecia a marca quando o atacante usava hífenes (`expresso-postal-entregas.top`) nem quando a colocava num subdomínio (`bancoaurora.pt.seguranca…verifica-conta.info`). Depois da correção — normalização de hífenes e verificação dos subdomínios —, a sensibilidade nos URLs com limiar 15 subiu de 0,75 para 0,88, e o email P02 passou de 70 para 95 pontos. Os 15 testes unitários continuaram a ser aprovados."),
  H2("5.5 Experiência de ablação: o valor da defesa em profundidade"),
  P("Para medir o contributo de cada camada, as pontuações foram recalculadas retirando uma camada de cada vez e, depois, mantendo apenas uma camada ativa (limiar 50)."),
  ...tabela("Resultados da ablação por camada (emails, limiar 50)", ["Configuração", "VP", "FN", "FP", "Sensibilidade", "Pontuação média (phishing)"], [
    ["Sistema completo", "9", "1", "0", "0,90", "88,0"],
    ["Sem ① cabeçalhos e autenticação", "8", "2", "0", "0,80", "60,5"],
    ["Sem ② domínios semelhantes", "9", "1", "0", "0,90", "77,5"],
    ["Sem ③ links e URLs", "8", "2", "0", "0,80", "80,0"],
    ["Sem ④ conteúdo e anexos", "9", "1", "0", "0,90", "74,0"],
    ["Só ① cabeçalhos e autenticação", "1", "9", "0", "0,10", "—"],
    ["Só ② domínios semelhantes", "0", "10", "0", "0,00", "—"],
    ["Só ③ links e URLs", "0", "10", "0", "0,00", "—"],
    ["Só ④ conteúdo e anexos", "0", "10", "0", "0,00", "—"],
  ], [3300, 800, 800, 800, 1500, 1870], { num: [1, 2, 3, 4, 5] }),
  P("Os resultados mostram dois factos importantes. Primeiro, **nenhuma camada isolada é suficiente**: a melhor (cabeçalhos e autenticação) deteta apenas 1 em 10 ataques. Segundo, **o sistema é tolerante à falha de uma camada**: retirando qualquer uma, a sensibilidade cai no máximo 10 pontos percentuais. A camada de cabeçalhos é a que mais contribui para a pontuação média (sem ela, desce de 88,0 para 60,5), o que confirma a importância de SPF, DKIM e DMARC. Estes resultados validam, com dados, o princípio da defesa em profundidade discutido na secção 3.8."),
  ...figura("grafico_sinais.png", "Frequência de cada sinal nos emails de phishing e nos legítimos", 520),
  P("A Figura 7 mostra ainda que os sinais `autenticacao_falhou`, `nome_vs_dominio` e `dominio_semelhante` só aparecem em phishing, sendo os mais discriminantes, enquanto `urgencia` e `pedido_dados` também surgem em emails legítimos — razão pela qual têm pesos baixos."),
  H2("5.6 Análise dos erros"),
  P("**Falso negativo — P08 (conta comprometida, 15 pontos).** O email foi enviado a partir da conta verdadeira de uma docente cuja palavra-passe teria sido roubada. Por isso, passa em SPF, DKIM e DMARC, o domínio é legítimo, o texto está bem escrito e o link aponta para um alojamento genérico sem sinais técnicos. O único sinal é o pedido de início de sessão. Este é o limite natural de qualquer detetor baseado no remetente e na forma da mensagem: **quando a origem é legítima, só o contexto (é normal a docente pedir isto?), a reputação do link ou o utilizador podem detetar o ataque**. A prevenção eficaz deste cenário está a montante — autenticação multifator nas contas, para que a palavra-passe roubada não baste."),
  P("**Zona de revisão — L04 e L07 (25 pontos, nível MÉDIO).** O aviso legítimo da universidade combina urgência com um pedido de início de sessão, tal como um phishing; e o colega que envia um `.zip` aciona a regra de anexos, porque os ficheiros comprimidos são usados para esconder malware. Nenhum é classificado como phishing, mas ambos são sinalizados para atenção. Este comportamento é aceitável e até desejável: mostra que os sinais de conteúdo, sozinhos, não devem bastar para bloquear uma mensagem."),
  P("**Comportamento inesperado — P06.** O email usa o domínio verdadeiro `nuvemdrive.com` no remetente (falsificação exata). Só foi detetado porque a autenticação falhou e o link usava punycode. Se o servidor recetor não registasse o resultado de SPF/DKIM/DMARC, a pontuação desceria para 55 — ainda acima do limiar, mas com pouca margem, o que reforça a dependência desta camada."),
  H2("5.7 Correspondência com os objetivos"),
  ...tabela("Grau de cumprimento dos objetivos específicos", ["Objetivo", "Evidência", "Cumprido"], [
    ["1. Caracterizar o phishing, tipos e fases", "Secções 3.1 a 3.3, Tabela 2, Figura 1", "Sim"],
    ["2. Explicar falsificação e SPF/DKIM/DMARC", "Secção 3.4, Tabela 3", "Sim"],
    ["3. Relacionar ameaças, vulnerabilidades e controlos", "Secção 3.6, Tabela 4", "Sim"],
    ["4. Desenvolver um detetor explicável", "Capítulo 4, repositório Git", "Sim"],
    ["5. Avaliar com metodologia definida e analisar erros", "Capítulo 5: 95% de exatidão, ablação, análise de FP/FN", "Sim"],
  ], [3500, 4170, 1400]),
  P("Os cinco objetivos específicos foram cumpridos. O alcance destes resultados está, no entanto, condicionado pelas limitações discutidas no capítulo seguinte, em particular a dimensão e a natureza sintética do conjunto de teste."),
];

// ---------------------------------------------------------------- 6. Discussão
const discussao = [
  H1("6. Discussão: limitações e propostas de melhoria"),
  H2("6.1 Limitações"),
  B("**Conjunto de teste pequeno e sintético.** Vinte emails construídos pelos autores permitem demonstrar e explicar o funcionamento, mas não estimar o desempenho real. Como as amostras foram criadas a conhecer as regras, os resultados são otimistas e não devem ser generalizados."),
  B("**Regras fixas.** Os atacantes adaptam-se: um phishing sem urgência, num domínio sem relação com a marca e com HTTPS escapa a várias regras. Os pesos foram definidos manualmente, não otimizados."),
  B("**Dependência do servidor recetor.** O sinal mais forte (autenticação) depende de o servidor registar o cabeçalho *Authentication-Results*; o detetor não faz as consultas DNS por si próprio."),
  B("**Contas comprometidas e BEC sofisticado** não são detetáveis apenas pela forma da mensagem (falso negativo P08)."),
  B("**Lista de domínios de referência manual**, que tem de ser mantida para cada organização; o cálculo do domínio registável é uma aproximação (não usa a *Public Suffix List*)."),
  B("**Âmbito limitado ao email:** não analisa SMS, chamadas, códigos QR em imagens, o conteúdo das páginas de destino nem o interior dos anexos."),
  B("**Expressões regulares por idioma:** cobre português e inglês; mensagens noutras línguas ou com erros propositados podem escapar."),
  H2("6.2 Propostas de melhoria"),
  N("Avaliar o detetor com corpora públicos de phishing e de emails legítimos, com centenas de amostras reais, e reportar intervalos de confiança.", "melh"),
  N("Verificar SPF, DKIM e DMARC diretamente através de consultas DNS, em vez de depender do cabeçalho do servidor.", "melh"),
  N("Consultar listas de reputação de URLs e a idade do registo do domínio (domínios com poucos dias são muito suspeitos).", "melh"),
  N("Usar a *Public Suffix List* para calcular corretamente o domínio registável e uma tabela completa de homóglifos Unicode.", "melh"),
  N("Ajustar os pesos automaticamente (por exemplo, regressão logística) e comparar com um modelo de aprendizagem automática, mantendo a explicabilidade.", "melh"),
  N("Integrar o detetor num servidor de email ou como extensão do cliente de email, com um botão \"reportar phishing\".", "melh"),
  N("Ler códigos QR presentes em imagens e analisar o URL que contêm.", "melh"),
];

// ---------------------------------------------------------------- 7. Conclusão
const conclusao = [
  H1("7. Conclusão"),
  P("O phishing continua a ser eficaz porque ataca o elo mais difícil de proteger: o fator humano. Os números do APWG, da Verizon e do CNCS mostram que o problema não está a diminuir — em Portugal, os incidentes registados pelo CERT.PT cresceram 40% em 2025 e cerca de metade estava ligada à exploração do fator humano."),
  P("Na parte teórica, o trabalho mostrou que o sucesso do phishing resulta da combinação de uma fragilidade técnica — o email não autentica o remetente por omissão — com gatilhos psicológicos como a urgência, a autoridade e o medo. Mecanismos como SPF, DKIM e DMARC impedem a falsificação exata de um domínio, mas não os domínios parecidos, os links enganadores ou as contas comprometidas, pelo que a proteção tem de ser feita em camadas: autenticação do domínio, filtragem, análise heurística, formação dos utilizadores e contenção através de autenticação multifator."),
  P("Na parte prática, desenvolveu-se um detetor heurístico, explicável e seguro por desenho, que atingiu 95% de exatidão no conjunto de teste, sem falsos positivos com o limiar escolhido. Mais importante do que o valor, os testes permitiram tirar conclusões fundamentadas: a experiência de ablação demonstrou que nenhuma camada isolada deteta mais de 10% dos ataques, os testes revelaram e permitiram corrigir dois defeitos do próprio detetor, e o único falso negativo — um email enviado de uma conta legítima comprometida — mostrou o limite das abordagens automáticas baseadas na forma da mensagem."),
  P("Conclui-se que a tecnologia ajuda muito, mas não substitui a atenção e o espírito crítico: a melhor defesa contra o phishing combina controlos técnicos, procedimentos organizacionais e utilizadores informados. Como trabalho futuro, propõe-se avaliar o detetor com dados reais em maior escala e integrá-lo diretamente no fluxo de email, para que cada alerta seja também uma oportunidade de aprendizagem."),
];

// ---------------------------------------------------------------- Bibliografia
const ref = (t) => new Paragraph({ indent: { left: 567, hanging: 567 }, spacing: { after: 100 }, children: runs(t) });
const bibliografia = [
  H1("Bibliografia"),
  ref("Anti-Phishing Working Group. (2025a). *Phishing activity trends report: 2nd quarter 2025*. APWG. https://docs.apwg.org/reports/apwg_trends_report_q2_2025.pdf"),
  ref("Anti-Phishing Working Group. (2025b). *Phishing activity trends report: 3rd quarter 2025*. APWG. https://docs.apwg.org/reports/apwg_trends_report_q3_2025.pdf"),
  ref("Anti-Phishing Working Group. (2026). *Phishing activity trends report: 4th quarter 2025*. APWG. https://docs.apwg.org/reports/apwg_trends_report_q4_2025.pdf"),
  ref("Centro Nacional de Cibersegurança. (2024). *Relatório Cibersegurança em Portugal – Riscos & Conflitos 2024* (5.ª ed.). Observatório de Cibersegurança do CNCS. https://www.cncs.gov.pt"),
  ref("Cialdini, R. B. (2006). *Influence: The psychology of persuasion* (ed. rev.). Harper Business."),
  ref("Costello, A. (2003). *Punycode: A bootstring encoding of Unicode for internationalized domain names in applications (IDNA)* (RFC 3492). IETF. https://www.rfc-editor.org/rfc/rfc3492"),
  ref("Crocker, D., Hansen, T., & Kucherawy, M. (2011). *DomainKeys Identified Mail (DKIM) signatures* (RFC 6376). IETF. https://www.rfc-editor.org/rfc/rfc6376"),
  ref("Hadnagy, C. (2018). *Social engineering: The science of human hacking* (2.ª ed.). Wiley."),
  ref("Kitterman, S. (2014). *Sender Policy Framework (SPF) for authorizing use of domains in email* (RFC 7208). IETF. https://www.rfc-editor.org/rfc/rfc7208"),
  ref("Kucherawy, M., & Zwicky, E. (2015). *Domain-based Message Authentication, Reporting, and Conformance (DMARC)* (RFC 7489). IETF. https://www.rfc-editor.org/rfc/rfc7489"),
  ref("Levenshtein, V. I. (1966). Binary codes capable of correcting deletions, insertions, and reversals. *Soviet Physics Doklady, 10*(8), 707–710."),
  ref("NPR. (2019, 25 de março). *Man pleads guilty to phishing scheme that fleeced Facebook, Google of $100 million*. https://www.npr.org/2019/03/25/706715377"),
  ref("Python Software Foundation. (2025). *email — An email and MIME handling package*. Python 3 documentation. https://docs.python.org/3/library/email.html"),
  ref("Resnick, P. (Ed.). (2008). *Internet message format* (RFC 5322). IETF. https://www.rfc-editor.org/rfc/rfc5322"),
  ref("Sábado. (2026). *Incidentes de segurança informática em Portugal aumentaram 40% em 2025*. https://www.sabado.pt/portugal/detalhe/incidentes-de-seguranca-informatica-em-portugal-aumentaram-40-em-2025"),
  ref("SecurityWeek. (2019). *Lithuanian man sentenced to prison over BEC scheme targeting Facebook, Google*. https://www.securityweek.com/lithuanian-man-sentenced-prison-over-bec-scheme-targeting-facebook-google/"),
  ref("Verizon. (2025). *2025 Data breach investigations report*. Verizon Business. https://www.verizon.com/business/resources/reports/dbir/"),
];

// ---------------------------------------------------------------- Anexos
const anexos = [
  H1("Anexos"),
  H2("Anexo A — Repositório Git e instruções de execução"),
  P("Repositório do projeto: **[inserir aqui o link do GitHub]**"),
  ...codigo([
    "phishing-anzol/",
    "├── README.md                  descrição do projeto e instruções",
    "├── relatorio/                 este relatório (.docx) e figuras",
    "├── poster/                    póster do trabalho",
    "├── demo/",
    "│   ├── detetor_phishing.py    detetor (camadas ① a ⑤)",
    "│   ├── gerar_amostras.py      gera os 20 emails fictícios",
    "│   ├── avaliar.py             testes, métricas, ablação e gráficos",
    "│   ├── test_detetor.py        15 testes unitários",
    "│   └── amostras/              *.eml e urls_teste.csv",
    "├── resultados/                logs JSON, CSV, metricas.md e gráficos",
    "└── visual/                    comparação lado a lado e diagramas",
  ]),
  P("Requisitos: Python 3.9 ou superior (o detetor usa apenas a biblioteca-padrão; os gráficos usam *matplotlib*). Execução:"),
  ...codigo([
    "cd demo",
    "python gerar_amostras.py                       # (re)gerar as amostras",
    "python detetor_phishing.py amostras/P01_banco_conta_bloqueada.eml",
    "python detetor_phishing.py --url \"http://185.23.44.10/login\"",
    "python -m unittest -v                          # testes unitários",
    "python avaliar.py                              # métricas e gráficos em ../resultados/",
  ]),
  H2("Anexo B — Excerto do registo (log) de análises"),
  P("Cada análise é registada numa linha JSON no ficheiro `resultados/log_analises.jsonl`. Exemplo (formatado):"),
  ...codigo([
    "{ \"timestamp\": \"2026-12-12T12:31:39+00:00\", \"tipo\": \"email\",",
    "  \"classe_real\": \"phishing\", \"alvo\": \"P07_bec_transferencia.eml\",",
    "  \"pontuacao\": 100, \"nivel\": \"ALTO\",",
    "  \"sinais\": [",
    "    { \"codigo\": \"autenticacao_falhou\", \"peso\": 25,",
    "      \"evidencia\": \"spf=softfail, dkim=none, dmarc=none\" },",
    "    { \"codigo\": \"dominio_semelhante\", \"peso\": 25,",
    "      \"evidencia\": \"Diretor Financeiro LojaSol <diretor.financeiro@lojasol-pt.com>\" },",
    "    { \"codigo\": \"reply_to_diferente\", \"peso\": 15,",
    "      \"evidencia\": \"dir.financeiro@correio-rapido.example\" },",
    "    { \"codigo\": \"pedido_dados\", \"peso\": 15, \"evidencia\": \"iban\" }, ... ] }",
  ]),
  H2("Anexo C — Resultados da análise de URLs"),
  ...tabela("Pontuação atribuída a cada URL de teste", ["URL", "Classe", "Pontuação"], [
    ["https://www.bancoaurora.pt/", "Legítimo", "0"],
    ["https://app.nuvemdrive.com/f/8sd7f6", "Legítimo", "0"],
    ["https://portal.univ-exemplo.pt/exames", "Legítimo", "0"],
    ["https://www.expressopostal.pt/seguimento?id=EP1", "Legítimo", "0"],
    ["https://lojasol.pt/campanhas/natal", "Legítimo", "0"],
    ["https://bit.ly/lojasol-natal", "Legítimo", "10"],
    ["http://bancoaurora-verificacao.xyz/login", "Phishing", "40"],
    ["http://185.23.44.10/nuvemdrive/login", "Phishing", "25"],
    ["https://bancoaur0ra.pt/atualizar", "Phishing", "25"],
    ["https://xn--nuvemdrve-x2a.com/login", "Phishing", "15"],
    ["http://bancoaurora.pt.seguranca.login.verifica-conta.info/", "Phishing", "50"],
    ["https://www.bancoaurora.pt@185.23.44.10/login", "Phishing", "35"],
    ["https://expresso-postal-entregas.top/pagar", "Phishing", "35"],
    ["https://docs-partilhados.example.net/enunciado", "Phishing", "0"],
  ], [5900, 1600, 1570], { num: [2] }),
  H2("Anexo D — Execução dos testes unitários"),
  ...codigo([
    "$ python -m unittest -v",
    "test_anexo_dupla_extensao ... ok",
    "test_bec_sem_links ... ok",
    "test_legitimos_baixo_risco ... ok",
    "test_limitacao_conhecida_conta_comprometida ... ok",
    "test_phishing_classico_alto ... ok",
    "test_pontuacao_limitada ... ok",
    "test_arroba ... ok",
    "test_ignora_mailto ... ok",
    "test_ip ... ok",
    "test_punycode ... ok",
    "test_subdominios ... ok",
    "test_url_legitima_sem_sinais ... ok",
    "test_dominio_registavel ... ok",
    "test_imitacao ... ok",
    "test_levenshtein ... ok",
    "----------------------------------------------------------------------",
    "Ran 15 tests in 0.052s",
    "OK",
  ]),
];

// ---------------------------------------------------------------- documento
const lista = (ref, fmt = LevelFormat.DECIMAL, txt = "%1.") => ({ reference: ref, levels: [{ level: 0, format: fmt, text: txt, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 340 } } } }] });

const doc = new Document({
  creator: "Lueji Covilhã",
  title: "Phishing: o anzol escondido no teu email",
  description: "Relatório técnico — Segurança Informática",
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: FONT, size: 23 }, paragraph: { spacing: { after: 120, line: 300, lineRule: LineRuleType.AUTO } } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 34, bold: true, color: AZUL }, paragraph: { spacing: { before: 120, after: 240 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 27, bold: true, color: AZUL }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true, color: "333333" }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 2 } },
      { id: "Legenda", name: "Legenda", basedOn: "Normal", next: "Normal",
        run: { font: FONT, size: 19, color: "444444" }, paragraph: { alignment: AlignmentType.CENTER, spacing: { after: 200 } } },
    ],
  },
  numbering: {
    config: [
      { reference: "bul", levels: [
        { level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 284 } } } },
        { level: 1, format: LevelFormat.BULLET, text: "–", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1134, hanging: 284 } } } }] },
      lista("num"), lista("fases"), lista("resp"), lista("melh"),
    ],
  },
  sections: [
    { properties: { page: { margin: { top: 1418, bottom: 1418, left: 1418, right: 1418 } } }, children: capa },
    {
      properties: { page: { margin: { top: 1418, bottom: 1418, left: 1418, right: 1418 }, pageNumbers: { start: 1 } } },
      headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
        children: [new TextRun({ text: "Phishing: o anzol escondido no teu email", size: 17, color: "888888", italics: true })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
        children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "666666" })] })] }) },
      children: [...resumo, ...indice, ...intro, ...metodologia, ...desenvolvimento, ...pratica, ...resultados,
        ...discussao, ...conclusao, ...bibliografia, ...anexos],
    },
  ],
});

Packer.toBuffer(doc).then((b) => {
  const out = path.join(__dirname, "Relatorio_Phishing.docx");
  fs.writeFileSync(out, b);
  console.log("OK", out);
});
