const CONFIG = {
  DB_KEY: "protestos360_db",
  STATUS_INICIAL: "Iniciar cobrança",
  CANHOTO_INICIAL: "Solicitar"
};

const SEC_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "Pragma": "no-cache",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer"
};

function getHojeISO_() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value || "1970";
  const m = parts.find((p) => p.type === "month")?.value || "01";
  const d = parts.find((p) => p.type === "day")?.value || "01";
  return `${y}-${m}-${d}`;
}

function getAgoraBR_() {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date()).replace(",", "");
}

function formatarDataBR_(isoDate) {
  if (!isoDate) return "";
  const partes = String(isoDate).split("-");
  if (partes.length !== 3) return String(isoDate);
  return `${partes[2]}/${partes[1]}/${partes[0]}`; }  function serialExcelParaISO_(valor) { const num = Number(valor); if (isNaN(num) \vert{}\vert{} num <= 20000 \vert{}\vert{} num > 80000) return ""; const utcMs = Date.UTC(1899, 11, 30) + Math.round(num) * 86400000; const d = new Date(utcMs); const ano = d.getUTCFullYear(); const mes = String(d.getUTCMonth() + 1).padStart(2, "0"); const dia = String(d.getUTCDate()).padStart(2, "0"); return `${ano}-${mes}-${dia}`;
}

function normalizarDataISO_(valor) {
  if (valor === null || valor === undefined || valor === "") return "";

  if (Object.prototype.toString.call(valor) === "[object Date]" && !isNaN(valor.getTime())) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(valor);
    const y = parts.find((p) => p.type === "year")?.value || "";
    const m = parts.find((p) => p.type === "month")?.value || "";
    const d = parts.find((p) => p.type === "day")?.value || "";
    return y && m && d ? `${y}-${m}-${d}` : ""; }  const txt = String(valor).trim(); if (!txt \vert{}\vert{} txt === "-" \vert{}\vert{} txt === ".") return "";  if (/^\d{5}$/.test(txt)) { return serialExcelParaISO_(txt); }  const matchBR = txt.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/); if (matchBR) { const dia = matchBR[1].padStart(2, "0"); const mes = matchBR[2].padStart(2, "0"); const ano = matchBR[3]; return `${ano}-${mes}-${dia}`;
  }

  const matchISO = txt.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (matchISO) {
    const ano = matchISO[1];
    const mes = matchISO[2].padStart(2, "0");
    const dia = matchISO[3].padStart(2, "0");
    return `${ano}-${mes}-${dia}`; }  return ""; }  function normalizarCodEstab_(cod) { if (cod === null \vert{}\vert{} cod === undefined) return ""; const limpo = String(cod).trim().replace(/^0+/, ""); return limpo \vert{}\vert{} "0"; }  function parseMoeda_(valor) { if (valor === null \vert{}\vert{} valor === undefined) return 0; if (typeof valor === "number") return isNaN(valor) ? 0 : Number(valor.toFixed(2));  let txt = String(valor).trim(); if (!txt \vert{}\vert{} txt === "-") return 0;  txt = txt.replace(/R\$/gi, "").replace(/\s+/g, "");  if (txt.includes(",") && txt.includes(".")) { txt = txt.replace(/\./g, "").replace(",", "."); } else if (txt.includes(",")) { txt = txt.replace(",", "."); }  const num = parseFloat(txt); return isNaN(num) ? 0 : Number(num.toFixed(2)); }  function normalizarStatusAntigo_(statusRaw) { const txt = String(statusRaw \vert{}\vert{} "").trim().toUpperCase(); if (!txt) return CONFIG.STATUS_INICIAL; if (txt.includes("PAGAMENTO") \vert{}\vert{} txt.includes("RECEBIDO") \vert{}\vert{} txt.includes("BAIXADO") \vert{}\vert{} txt.includes("PAGO")) { return "Pagamento recebido"; } if (txt.includes("EM COBRAN") \vert{}\vert{} txt.includes("COBRANÇA")) { return "Em cobrança"; } if (txt.includes("INICIAR")) { return "Iniciar cobrança"; } return String(statusRaw).trim(); }  function classificarCobranca_(agenteCobrador) { const txt = String(agenteCobrador \vert{}\vert{} "").trim().toUpperCase(); if (!txt) return "Cobrança Externa";  const ehDevolvidoAssessoria = txt.includes("DEVOLVID") && (txt.includes("ASSESSORIA") \vert{}\vert{} txt.includes("LITIGIO") \vert{}\vert{} txt.includes("LITÍGIO") \vert{}\vert{} txt.includes("JURIDICO") \vert{}\vert{} txt.includes("JURÍDICO") \vert{}\vert{} txt.includes("COBRANCA") \vert{}\vert{} txt.includes("COBRANÇA")); if (ehDevolvidoAssessoria) { return "Devolvidos Assessoria"; }  const palavrasExterna = [ "ASSESSORIA", "LITIGIO", "LITÍGIO", "JUDICIAL", "CONCORDATA", "HOLD BRASIL", "DRA PAOLA", "ADVOG", "JURIDICO", "JURÍDICO" ]; if (palavrasExterna.some((p) => txt.includes(p))) { return "Cobrança Externa"; }  const ehContaCorrente = /^CC\b/.test(txt); const palavrasBanco = [ "BANCO", "SANTANDER", "ITAU", "ITAÚ", "BRADESCO", "CAIXA", "SAFRA", "SICOOB", "SICREDI", "BTG", "INTER", "BANRISUL", "CITIBANK", "DAYCOVAL", "ORIGINAL", "VOTORANTIM" ];  const ehBanco = palavrasBanco.some((b) => txt.includes(b)); return (ehContaCorrente \vert{}\vert{} ehBanco) ? "Cobrança Interna" : "Cobrança Externa"; }  function calcularAtrasoEAgings_(vencimentoISO, dataCorteISO) { const corte = normalizarDataISO_(dataCorteISO) \vert{}\vert{} getHojeISO_(); const venc = normalizarDataISO_(vencimentoISO);  if (!venc) { return { dataCorte: corte, diasEmAberto: 0, aging: "Sem vencimento" }; }  const dCorte = new Date(`${corte}T00:00:00Z`);
  const dVenc = new Date(`${venc}T00:00:00Z`); const diffMs = dCorte.getTime() - dVenc.getTime(); const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24));  let aging = ""; if (dias <= 0) { aging = "00. A vencer / Vence hoje"; } else if (dias <= 30) { aging = "01. Vencidos até 30 dias"; } else { const faixaNum = Math.ceil(dias / 30); const inicio = (faixaNum - 1) * 30 + 1; const fim = faixaNum * 30; const prefixo = String(faixaNum).padStart(2, "0"); aging = `${prefixo}. Vencidos de ${inicio} a${fim} dias`;
  }

  return {
    dataCorte: corte,
    diasEmAberto: dias,
    aging: aging
  };
}

function chaveCliente_(codCliente, cliente) {
  const cod = String(codCliente || "").trim().toUpperCase();
  const nome = String(cliente || "SEM CLIENTE").trim().toUpperCase().replace(/\s+/g, " ");
  return `${cod}\vert{}${nome}`;
}

function bancoVazio_() {
  return { titulos: [], historico: [], acompanhamentoClientes: {} };
}

async function obterBancoKV_(env) {
  const raw = await env.KV.get(CONFIG.DB_KEY);
  if (!raw) return bancoVazio_();
  try {
    const parsed = JSON.parse(raw);
    return {
      titulos: Array.isArray(parsed.titulos) ? parsed.titulos : [],
      historico: Array.isArray(parsed.historico) ? parsed.historico : [],
      acompanhamentoClientes: (parsed.acompanhamentoClientes && typeof parsed.acompanhamentoClientes === "object")
        ? parsed.acompanhamentoClientes
        : {}
    };
  } catch (e) {
    return bancoVazio_();
  }
}

async function salvarBancoKV_(env, dataObj) {
  await env.KV.put(CONFIG.DB_KEY, JSON.stringify(dataObj));
}

function sincronizarAcompanhamentoClientes_(dataObj) {
  if (!dataObj.acompanhamentoClientes || typeof dataObj.acompanhamentoClientes !== "object") {
    dataObj.acompanhamentoClientes = {};
  }
  const mapaAcomp = dataObj.acompanhamentoClientes;
  const gruposInternosAbertos = {};

  dataObj.titulos.forEach((t) => {
    const carteira = classificarCobranca_(t.agenteCobrador);
    if (carteira !== "Cobrança Interna") return;

    const statusNorm = normalizarStatusAntigo_(t.status);
    if (statusNorm === "Pagamento recebido") return;

    const saldo = parseMoeda_(t.saldoAReceber);
    if (saldo <= 0) return;

    const chave = chaveCliente_(t.codCliente, t.cliente);

    if (!gruposInternosAbertos[chave]) {
      gruposInternosAbertos[chave] = {
        chave: chave,
        codEstab: normalizarCodEstab_(t.codEstab),
        codCliente: String(t.codCliente || "").trim(),
        cliente: String(t.cliente || "SEM CLIENTE").trim(),
        valorTotal: 0,
        emCobranca: 0,
        iniciarCobranca: 0
      };
    }

    const g = gruposInternosAbertos[chave];
    g.valorTotal = Number((g.valorTotal + saldo).toFixed(2));
    if (statusNorm === "Em cobrança") {
      g.emCobranca = Number((g.emCobranca + saldo).toFixed(2));
    } else if (statusNorm === "Iniciar cobrança") {
      g.iniciarCobranca = Number((g.iniciarCobranca + saldo).toFixed(2));
    }
    if (!g.codEstab && t.codEstab) {
      g.codEstab = normalizarCodEstab_(t.codEstab);
    }
  });

  Object.keys(gruposInternosAbertos).forEach((chave) => {
    const g = gruposInternosAbertos[chave];
    const atual = mapaAcomp[chave];

    if (!atual) {
      mapaAcomp[chave] = {
        chave: chave,
        codEstab: g.codEstab,
        codCliente: g.codCliente,
        cliente: g.cliente,
        valorTotal: g.valorTotal,
        emCobranca: g.emCobranca,
        iniciarCobranca: g.iniciarCobranca,
        inicioCobranca: "",
        ultimaAtualizacao: "",
        historicoCobranca: "",
        statusCobranca: "Em cobrança",
        vencimentoProposta: ""
      };
    } else {
      atual.codEstab = g.codEstab || atual.codEstab;
      atual.codCliente = g.codCliente || atual.codCliente;
      atual.cliente = g.cliente || atual.cliente;
      atual.valorTotal = g.valorTotal;
      atual.emCobranca = g.emCobranca;
      atual.iniciarCobranca = g.iniciarCobranca;
      if (!atual.statusCobranca) {
        atual.statusCobranca = "Em cobrança";
      }
    }
  });

  return { mapaAcomp: mapaAcomp, chavesAtivas: gruposInternosAbertos };
}

function montarRegistroDetalhe_(t, acaoExtra) {
  return {
    codEstab: t.codEstab || "",
    codCliente: t.codCliente || "",
    cliente: t.cliente || "",
    fatura: t.fatura || "",
    nf: t.nf || "",
    agenteCobrador: t.agenteCobrador || "",
    emissao: formatarDataBR_(t.emissao),
    vencimento: formatarDataBR_(t.vencimento),
    valorTitulo: Number(t.valorTitulo || 0),
    valorRecebido: Number(t.valorRecebido || 0),
    saldoAReceber: Number(t.saldoAReceber || 0),
    status: t.status || "",
    dataPagamento: formatarDataBR_(t.dataPagamento),
    observacao: acaoExtra || ""
  };
}

function limparBaseCompleta_(data) {
  const vazia = {
    titulos: [],
    historico: [{
      id: "log_" + Date.now(),
      dataHora: getAgoraBR_(),
      tipo: "Limpeza de base",
      descricao: "Base de dados zerada manualmente após confirmação.",
      titulosDetalhe: []
    }],
    acompanhamentoClientes: {}
  };
  Object.assign(data, vazia);
  return { sucesso: true };
}

function importarPlanilhaAntiga_(data, linhasMatriz, registrarLogFinal) {
  if (!Array.isArray(linhasMatriz) || linhasMatriz.length === 0) {
    return { sucesso: false, adicionados: 0, jaExistentes: 0, totalBase: 0 };
  }

  const hojeISO = getHojeISO_();
  const mapaExistentes = {};
  data.titulos.forEach((t) => {
    const chave = `${normalizarCodEstab_(t.codEstab)}\vert{}${String(t.fatura || "").trim().toUpperCase()}`;
    mapaExistentes[chave] = t;
  });

  let adicionados = 0;
  let jaExistentes = 0;

  for (let i = 0; i < linhasMatriz.length; i++) {
    const row = linhasMatriz[i];
    if (!row || !Array.isArray(row)) continue;

    const codEstabRaw = row[0];
    const codCliente = String(row[1] || "").trim();
    const cliente = String(row[2] || "").trim();
    const fatura = String(row[4] || "").trim();
    const nf = String(row[5] || "").trim();
    const agenteCobrador = String(row[6] || "").trim();
    const situacaoTitulo = String(row[7] || "").trim() || "PROTES - PROTESTO";

    const estabLower = String(codEstabRaw || "").trim().toLowerCase();
    if (!fatura || !cliente || estabLower === "cod estab" || estabLower === "") {
      continue;
    }

    const codEstab = normalizarCodEstab_(codEstabRaw);
    const chave = `${codEstab}\vert{}${fatura.toUpperCase()}`;

    const emissaoISO = normalizarDataISO_(row[7]) || normalizarDataISO_(row[8]);
    const vencimentoISO = normalizarDataISO_(row[8]) || normalizarDataISO_(row[9]);
    const valorTitulo = parseMoeda_(row[9]) || parseMoeda_(row[10]);
    const valorRecebido = parseMoeda_(row[10]) || parseMoeda_(row[11]);
    const saldoBruto = parseMoeda_(row[11]) || parseMoeda_(row[12]);
    const statusNorm = normalizarStatusAntigo_(row[12] || row[13]);

    const saldoAReceber = (statusNorm === "Pagamento recebido")
      ? 0
      : (saldoBruto > 0 ? saldoBruto : Math.max(0, Number((valorTitulo - valorRecebido).toFixed(2))));

    const dataPagamentoISO = normalizarDataISO_(row[13]) || normalizarDataISO_(row[14]);
    const canhotoRaw = String((row[19] !== undefined && String(row[19]).trim() !== "") ? row[19] : (row[20] || "")).trim();
    const nroCanhoto = (!canhotoRaw || canhotoRaw === ".") ? CONFIG.CANHOTO_INICIAL : canhotoRaw;
    const followUpISO = normalizarDataISO_(row[20]) || normalizarDataISO_(row[21]) || hojeISO;
    const dataEfetivaProtestoISO = normalizarDataISO_(row[23]) || normalizarDataISO_(row[24]);

    if (mapaExistentes[chave]) {
      const existente = mapaExistentes[chave];
      existente.codCliente = codCliente || existente.codCliente;
      existente.cliente = cliente || existente.cliente;
      existente.nf = nf || existente.nf;
      existente.agenteCobrador = agenteCobrador || existente.agenteCobrador;
      existente.tipoCobranca = classificarCobranca_(existente.agenteCobrador);
      existente.emissao = emissaoISO || existente.emissao;
      existente.vencimento = vencimentoISO || existente.vencimento;
      if (valorTitulo > 0) existente.valorTitulo = valorTitulo;
      existente.valorRecebido = valorRecebido;
      existente.status = statusNorm || existente.status;
      existente.saldoAReceber = (existente.status === "Pagamento recebido") ? 0 : saldoAReceber;
      if (dataPagamentoISO) existente.dataPagamento = dataPagamentoISO;
      if (dataEfetivaProtestoISO) existente.dataEfetivaProtesto = dataEfetivaProtestoISO;
      jaExistentes++;
      continue;
    }

    const novoTitulo = {
      id: `${codEstab}_${fatura}_HIST_${i}_${Date.now()}`,
      codEstab: codEstab,
      codCliente: codCliente,
      cliente: cliente,
      fatura: fatura,
      nf: nf,
      agenteCobrador: agenteCobrador,
      tipoCobranca: classificarCobranca_(agenteCobrador),
      situacaoTitulo: situacaoTitulo,
      emissao: emissaoISO,
      vencimento: vencimentoISO,
      valorTitulo: valorTitulo,
      valorRecebido: valorRecebido,
      saldoAReceber: saldoAReceber,
      protestado: true,
      status: statusNorm,
      dataPagamento: dataPagamentoISO,
      nroCanhoto: nroCanhoto,
      followUpInclusaoBase: followUpISO,
      dataEfetivaProtesto: dataEfetivaProtestoISO
    };

    data.titulos.push(novoTitulo);
    mapaExistentes[chave] = novoTitulo;
    adicionados++;
  }

  if (registrarLogFinal !== false && (adicionados > 0 || jaExistentes > 0)) {
    data.historico.unshift({
      id: "log_" + Date.now(),
      dataHora: getAgoraBR_(),
      tipo: "Atualização da base",
      descricao: `Base Protesto importada em ${formatarDataBR_(hojeISO)}:${adicionados} título(s) incluído(s) (${jaExistentes} atualizado(s)/existente(s)).`, titulosDetalhe: [] }); }  sincronizarAcompanhamentoClientes_(data); return { sucesso: true, adicionados: adicionados, jaExistentes: jaExistentes, totalBase: data.titulos.length }; }  function limparLinhasPlanilha_(linhasMatriz) { if (!Array.isArray(linhasMatriz) \vert{}\vert{} linhasMatriz.length === 0) return [];  const titulosLimpos = []; let ultimoTitulo = null;  for (let i = 0; i < linhasMatriz.length; i++) { const row = linhasMatriz[i]; if (!row \vert{}\vert{} !Array.isArray(row)) continue;  const codEstabRaw = row[0]; const codCliente = String(row[2] \vert{}\vert{} "").trim(); const cliente = String(row[3] \vert{}\vert{} "").trim(); const nroDocumento = String(row[6] \vert{}\vert{} "").trim(); const nroDocOrigem = String(row[7] \vert{}\vert{} "").trim(); const agenteCobrador = String(row[8] \vert{}\vert{} "").trim(); const emissaoISO = normalizarDataISO_(row[10]); const vencimentoISO = normalizarDataISO_(row[11]); const valorTitulo = parseMoeda_(row[14]); const valorRecebido = parseMoeda_(row[17]); const saldoAReceber = parseMoeda_(row[18]);  if (String(codEstabRaw \vert{}\vert{} "").trim().toLowerCase() === "cod estab") { continue; }  const codEstab = normalizarCodEstab_(codEstabRaw); const temLinhaPrincipal = Boolean(codEstabRaw && String(codEstabRaw).trim() !== "" && nroDocumento !== "");  if (temLinhaPrincipal) { const nfs = nroDocOrigem ? [nroDocOrigem] : []; ultimoTitulo = { codEstab: codEstab, codCliente: codCliente, cliente: cliente, fatura: nroDocumento, nfs: nfs, nfTexto: nfs.join(" / "), agenteCobrador: agenteCobrador, tipoCobranca: classificarCobranca_(agenteCobrador), emissao: emissaoISO, vencimento: vencimentoISO, valorTitulo: valorTitulo, valorRecebido: valorRecebido, saldoAReceber: saldoAReceber }; titulosLimpos.push(ultimoTitulo); } else if (ultimoTitulo && nroDocOrigem && nroDocOrigem.toLowerCase() !== "nro doc origem") { if (!ultimoTitulo.nfs.includes(nroDocOrigem)) { ultimoTitulo.nfs.push(nroDocOrigem); ultimoTitulo.nfTexto = ultimoTitulo.nfs.join(" / "); } } }  return titulosLimpos; }  function importarTitulosERPLimpos_(data, listaTitulosLimpos, registrarLogFinal, encerrarLote, chavesCompletas) { if (!Array.isArray(listaTitulosLimpos)) { return { sucesso: false, adicionados: 0, jaExistentes: 0, transferidos: 0, baixadosPagos: 0, totalBase: 0 }; }  const hojeISO = getHojeISO_(); const agoraBR = getAgoraBR_();  const mapaExistentes = {}; data.titulos.forEach((t) => { const chave = `${normalizarCodEstab_(t.codEstab)}|${String(t.fatura \vert{}\vert{} "").trim().toUpperCase()}`; mapaExistentes[chave] = t; });  const chavesNoRelatorioNovo = {}; if (Array.isArray(chavesCompletas)) { chavesCompletas.forEach((ch) => { const k = String(ch \vert{}\vert{} "").trim().toUpperCase(); if (k) chavesNoRelatorioNovo[k] = true; }); }  let adicionados = 0; let jaExistentes = 0; const detalhesTransferidos = []; const detalhesDevolvidos = []; const detalhesPagos = [];  listaTitulosLimpos.forEach((item, idx) => { const codEstab = normalizarCodEstab_(item.codEstab); const fatura = String(item.fatura \vert{}\vert{} "").trim(); if (!codEstab \vert{}\vert{} !fatura) return;  const chave = `${codEstab}|${fatura.toUpperCase()}`; chavesNoRelatorioNovo[chave] = true;  const novoAgente = String(item.agenteCobrador \vert{}\vert{} "").trim(); const novaCarteira = classificarCobranca_(novoAgente); const valorTit = parseMoeda_(item.valorTitulo); const valorRec = parseMoeda_(item.valorRecebido); const saldoRaw = parseMoeda_(item.saldoAReceber); const saldoFinal = saldoRaw > 0 ? saldoRaw : Math.max(0, Number((valorTit - valorRec).toFixed(2)));  if (mapaExistentes[chave]) { const existente = mapaExistentes[chave]; const carteiraAnterior = classificarCobranca_(existente.agenteCobrador);  if (novoAgente) existente.agenteCobrador = novoAgente; existente.tipoCobranca = novaCarteira; if (item.nfTexto) existente.nf = String(item.nfTexto).trim(); if (item.cliente) existente.cliente = String(item.cliente).trim(); if (item.codCliente) existente.codCliente = String(item.codCliente).trim();  if (carteiraAnterior === "Cobrança Interna" && novaCarteira === "Cobrança Externa") { existente.dataTransferenciaExterna = hojeISO; detalhesTransferidos.push(montarRegistroDetalhe_(existente, "Transferido para Cobrança Externa")); } if (carteiraAnterior === "Cobrança Externa" && novaCarteira === "Devolvidos Assessoria") { existente.dataDevolucaoAssessoria = hojeISO; detalhesDevolvidos.push(montarRegistroDetalhe_(existente, "Devolvido pela Assessoria")); }  if (existente.status !== "Pagamento recebido") { if (valorTit > 0) existente.valorTitulo = valorTit; existente.valorRecebido = valorRec; existente.saldoAReceber = saldoFinal; }  jaExistentes++; } else { const novoTitulo = { id: `${codEstab}_${fatura}_${Date.now()}_${idx}`, codEstab: codEstab, codCliente: String(item.codCliente \vert{}\vert{} "").trim(), cliente: String(item.cliente \vert{}\vert{} "").trim(), fatura: fatura, nf: String(item.nfTexto \vert{}\vert{} "").trim(), agenteCobrador: novoAgente, tipoCobranca: novaCarteira, situacaoTitulo: "PROTES - PROTESTO", emissao: normalizarDataISO_(item.emissao), vencimento: normalizarDataISO_(item.vencimento), valorTitulo: valorTit, valorRecebido: valorRec, saldoAReceber: saldoFinal, protestado: true, status: CONFIG.STATUS_INICIAL, dataPagamento: "", nroCanhoto: CONFIG.CANHOTO_INICIAL, followUpInclusaoBase: hojeISO, dataEfetivaProtesto: "", novoNaBase: true };  data.titulos.push(novoTitulo); mapaExistentes[chave] = novoTitulo; adicionados++; } });  if (encerrarLote !== false) { data.titulos.forEach((t) => { const chave = `${normalizarCodEstab_(t.codEstab)}|${String(t.fatura \vert{}\vert{} "").trim().toUpperCase()}`; const carteiraAtual = classificarCobranca_(t.agenteCobrador); t.tipoCobranca = carteiraAtual; if (t.status !== "Pagamento recebido" && !chavesNoRelatorioNovo[chave]) { t.status = "Pagamento recebido"; t.valorRecebido = Number(t.valorTitulo \vert{}\vert{} 0); t.saldoAReceber = 0; t.dataPagamento = hojeISO; const rotuloOrigem = carteiraAtual === "Cobrança Interna" ? "Pago (Cobrança Interna - ausente no relatório)" : (carteiraAtual === "Devolvidos Assessoria" ? "Pago (Devolvidos Assessoria - ausente no relatório)" : "Pago (Assessoria / Externa - ausente no relatório)"); detalhesPagos.push(montarRegistroDetalhe_(t, rotuloOrigem)); } }); }  const ts = Date.now();  if (detalhesTransferidos.length > 0) { data.historico.unshift({ id: "log_transf_" + ts, dataHora: agoraBR, tipo: "Transferência p/ Externa", descricao: `Em ${formatarDataBR_(hojeISO)} foram transferidos para cobrança externa ${detalhesTransferidos.length} título(s).`, titulosDetalhe: detalhesTransferidos }); }  if (detalhesDevolvidos.length > 0) { data.historico.unshift({ id: "log_dev_" + ts, dataHora: agoraBR, tipo: "Devolução da Assessoria", descricao: `Em ${formatarDataBR_(hojeISO)} foram devolvidos pela assessoria ${detalhesDevolvidos.length} título(s).`, titulosDetalhe: detalhesDevolvidos }); }  if (detalhesPagos.length > 0) { data.historico.unshift({ id: "log_pago_" + ts, dataHora: agoraBR, tipo: "Pagamento Identificado", descricao: `Em ${formatarDataBR_(hojeISO)} foram marcados como Pagamento recebido (saldo zerado, data pagamento ${formatarDataBR_(hojeISO)})${detalhesPagos.length} título(s).`,
      titulosDetalhe: detalhesPagos
    });
  }

  if (registrarLogFinal !== false && (adicionados > 0 || jaExistentes > 0 || detalhesTransferidos.length > 0 || detalhesPagos.length > 0)) {
    data.historico.unshift({
      id: "log_erp_" + ts,
      dataHora: agoraBR,
      tipo: "Atualização da base",
      descricao: `Relatório novo processado em ${formatarDataBR_(hojeISO)}: ${adicionados} incluído(s), ${jaExistentes} atualizado(s), ${detalhesTransferidos.length} transferido(s) p/ externa e${detalhesPagos.length} marcado(s) como pago.`,
      titulosDetalhe: []
    });
  }

  sincronizarAcompanhamentoClientes_(data);
  return {
    sucesso: true,
    adicionados: adicionados,
    jaExistentes: jaExistentes,
    transferidos: detalhesTransferidos.length,
    devolvidos: detalhesDevolvidos.length,
    baixadosPagos: detalhesPagos.length,
    totalBase: data.titulos.length
  };
}

function atualizarAcompanhamentoCliente_(data, chaveCliente, atualizacoes) {
  const sync = sincronizarAcompanhamentoClientes_(data);
  const registro = sync.mapaAcomp[chaveCliente];

  if (!registro) {
    return { sucesso: false, mensagem: "Cliente não encontrado." };
  }

  if (typeof atualizacoes.inicioCobranca === "string") {
    registro.inicioCobranca = normalizarDataISO_(atualizacoes.inicioCobranca);
  }
  if (typeof atualizacoes.ultimaAtualizacao === "string") {
    registro.ultimaAtualizacao = normalizarDataISO_(atualizacoes.ultimaAtualizacao);
  }
  if (typeof atualizacoes.historicoCobranca === "string") {
    registro.historicoCobranca = atualizacoes.historicoCobranca;
  }
  if (typeof atualizacoes.statusCobranca === "string" && atualizacoes.statusCobranca.trim() !== "") {
    registro.statusCobranca = atualizacoes.statusCobranca.trim();
  }
  if (typeof atualizacoes.vencimentoProposta === "string") {
    registro.vencimentoProposta = normalizarDataISO_(atualizacoes.vencimentoProposta);
  }

  sync.mapaAcomp[chaveCliente] = registro;
  return { sucesso: true, cliente: registro };
}

function atualizarTitulo_(data, idTitulo, atualizacoes) {
  const idx = data.titulos.findIndex((t) => String(t.id) === String(idTitulo));
  if (idx === -1) {
    return { sucesso: false, mensagem: "Título não encontrado." };
  }

  const atual = data.titulos[idx];
  const statusAnterior = atual.status;

  if (typeof atualizacoes.status === "string" && atualizacoes.status.trim() !== "") {
    atual.status = normalizarStatusAntigo_(atualizacoes.status.trim());
    if (atual.status === "Em cobrança" || atual.status === "Pagamento recebido") {
      atual.novoNaBase = false;
    }
    if (atual.status === "Pagamento recebido") {
      atual.saldoAReceber = 0;
      if (!atual.dataPagamento) {
        atual.dataPagamento = getHojeISO_();
      }
    }
  }
  if (typeof atualizacoes.nroCanhoto === "string") {
    atual.nroCanhoto = atualizacoes.nroCanhoto.trim() || "Solicitar";
  }
  if (typeof atualizacoes.dataPagamento === "string") {
    atual.dataPagamento = normalizarDataISO_(atualizacoes.dataPagamento);
  }
  if (typeof atualizacoes.followUpInclusaoBase === "string") {
    atual.followUpInclusaoBase = normalizarDataISO_(atualizacoes.followUpInclusaoBase);
  }
  if (typeof atualizacoes.dataEfetivaProtesto === "string") {
    atual.dataEfetivaProtesto = normalizarDataISO_(atualizacoes.dataEfetivaProtesto);
  }

  data.titulos[idx] = atual;

  if (statusAnterior !== atual.status) {
    data.historico.unshift({
      id: "log_" + Date.now(),
      dataHora: getAgoraBR_(),
      tipo: "Atualização da base",
      descricao: `Estab ${atual.codEstab} \vert{}${atual.cliente || "Sem cliente"} (Fatura ${atual.fatura \vert{}\vert{} "-"} / NF-e ${atual.nf || "-"}): ${statusAnterior} ->${atual.status}`,
      titulosDetalhe: [montarRegistroDetalhe_(atual, statusAnterior + " -> " + atual.status)]
    });
  }

  sincronizarAcompanhamentoClientes_(data);
  return { sucesso: true, titulo: atual };
}

function montarDadosApp_(data) {
  const hojeISO = getHojeISO_();
  const sync = sincronizarAcompanhamentoClientes_(data);

  const titulosCalculados = data.titulos.map((t) => {
    const calc = calcularAtrasoEAgings_(t.vencimento, hojeISO);
    const dataPagISO = normalizarDataISO_(t.dataPagamento);
    const followUpISO = normalizarDataISO_(t.followUpInclusaoBase) || hojeISO;
    const protestoISO = normalizarDataISO_(t.dataEfetivaProtesto);
    const statusNorm = normalizarStatusAntigo_(t.status);
    const carteira = classificarCobranca_(t.agenteCobrador);
    const vTit = parseMoeda_(t.valorTitulo);
    const vRec = parseMoeda_(t.valorRecebido);
    const sRaw = parseMoeda_(t.saldoAReceber);
    const saldoCalculado = (statusNorm === "Pagamento recebido")
      ? 0
      : (sRaw > 0 ? sRaw : Math.max(0, Number((vTit - vRec).toFixed(2))));

    const chCli = chaveCliente_(t.codCliente, t.cliente);
    let statusAcompTitulo = "";
    if (carteira === "Cobrança Interna" && statusNorm !== "Pagamento recebido" && saldoCalculado > 0) {
      const acomp = sync.mapaAcomp[chCli];
      statusAcompTitulo = (acomp && acomp.statusCobranca) ? acomp.statusCobranca : "Em cobrança";
    }

    let mesPag = "";
    let anoPag = "";
    if (dataPagISO) {
      const p = dataPagISO.split("-");
      anoPag = p[0];
      mesPag = p[1];
    }

    let mesInc = "";
    let anoInc = "";
    if (followUpISO) {
      const f = followUpISO.split("-");
      anoInc = f[0];
      mesInc = f[1];
    }

    return Object.assign({}, t, {
      status: statusNorm,
      saldoAReceber: saldoCalculado,
      tipoCobranca: carteira,
      statusAcompanhamento: statusAcompTitulo,
      dataCorte: hojeISO,
      dataCorteFormatada: formatarDataBR_(hojeISO),
      diasEmAberto: calc.diasEmAberto,
      aging: calc.aging,
      emissaoFormatada: formatarDataBR_(t.emissao),
      vencimentoFormatada: formatarDataBR_(t.vencimento),
      dataPagamento: dataPagISO,
      dataPagamentoFormatada: formatarDataBR_(dataPagISO),
      mesPagamento: mesPag,
      anoPagamento: anoPag,
      followUpInclusaoBase: followUpISO,
      followUpFormatado: formatarDataBR_(followUpISO),
      mesInclusao: mesInc,
      anoInclusao: anoInc,
      dataEfetivaProtesto: protestoISO,
      dataEfetivaProtestoFormatada: formatarDataBR_(protestoISO),
      dataTransferenciaExterna: normalizarDataISO_(t.dataTransferenciaExterna),
      dataDevolucaoAssessoria: normalizarDataISO_(t.dataDevolucaoAssessoria)
    });
  });

  const acompanhamentoClientes = Object.keys(sync.chavesAtivas).map((chave) => {
    const item = sync.mapaAcomp[chave];
    const inicioISO = normalizarDataISO_(item.inicioCobranca);
    const ultAttISO = normalizarDataISO_(item.ultimaAtualizacao);
    const vencPropISO = normalizarDataISO_(item.vencimentoProposta);
    const propostaVencida = Boolean(vencPropISO && vencPropISO <= hojeISO);

    return Object.assign({}, item, {
      inicioCobranca: inicioISO,
      inicioCobrancaFormatada: formatarDataBR_(inicioISO),
      ultimaAtualizacao: ultAttISO,
      ultimaAtualizacaoFormatada: formatarDataBR_(ultAttISO),
      vencimentoProposta: vencPropISO,
      vencimentoPropostaFormatada: formatarDataBR_(vencPropISO),
      propostaVencida: propostaVencida
    });
  });

  const historicoNormalizado = (data.historico || []).map((h, i) => ({
    id: h.id || ("hist_" + i),
    dataHora: h.dataHora || "",
    tipo: h.tipo || "Atualização da base",
    descricao: h.descricao || "",
    titulosDetalhe: Array.isArray(h.titulosDetalhe) ? h.titulosDetalhe : []
  }));

  return {
    hojeISO: hojeISO,
    hojeFormatado: formatarDataBR_(hojeISO),
    titulos: titulosCalculados,
    acompanhamentoClientes: acompanhamentoClientes,
    historico: historicoNormalizado
  };
}

function gerarMatrizFechamentoMensal_(data, filtroCarteira) {
  const dados = montarDadosApp_(data);
  const lista = dados.titulos.filter((t) => {
    if (!filtroCarteira || filtroCarteira === "TODAS") return true;
    return t.tipoCobranca === filtroCarteira;
  });

  const cabecalho = [
    "Cod Estab", "Cod Cliente", "Cliente", "Fatura", "NF-e",
    "Agente Cobrador atualizado", "Situação do Título", "Emissão", "Vencimento",
    "Valor do Título", "Valor Recebido", "Saldo a Receber", "STATUS",
    "Data do Pagamento", "Mês Pagamento", "Ano Pagamento", "Dias em aberto",
    "Data corte", "Aging", "Nro Canhoto", "FollowUp - Inclusão Base",
    "Mes Inclusao", "Ano Inclusao", "DATA EFETIVA PROTESTO"
  ];

  const linhas = lista.map((t) => [
    t.codEstab, t.codCliente, t.cliente, t.fatura, t.nf,
    t.agenteCobrador, t.situacaoTitulo || "PROTES - PROTESTO",
    t.emissaoFormatada, t.vencimentoFormatada, t.valorTitulo,
    t.valorRecebido, t.saldoAReceber, t.status, t.dataPagamentoFormatada,
    t.mesPagamento, t.anoPagamento, t.diasEmAberto, t.dataCorteFormatada,
    t.aging, t.nroCanhoto, t.followUpFormatado, t.mesInclusao,
    t.anoInclusao, t.dataEfetivaProtestoFormatada
  ]);

  return [cabecalho].concat(linhas);
}

const HTML_PAGE = String.raw`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Controle de Cobrança</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<script src="https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js"></script>
<style>
:root{--bg-page:#F4F6F9;--bg-surface:#FFFFFF;--bg-muted:#F8FAFC;--bg-hover:#F1F5F9;--border-line:#E2E8F0;--border-strong:#CBD5E1;--text-main:#0F172A;--text-sub:#475569;--text-soft:#64748B;--brand:#1B365D;--brand-hover:#152A49;--brand-tint:#EFF4FA;--danger:#B91C1C;--danger-bg:#FEF2F2;--danger-border:#FECACA;--warn-bg:#FEE2E2;--warn-border:#FCA5A5;--ok:#15803D;--ok-bg:#F0FDF4;--ok-border:#BBF7D0}
*{box-sizing:border-box;margin:0;padding:0}
body{background-color:var(--bg-page);color:var(--text-main);font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13px;line-height:1.4;display:flex;min-height:100vh}
#lockScreen{position:fixed;inset:0;background-color:var(--bg-page);display:flex;align-items:center;justify-content:center;z-index:2000;padding:16px}
.lock-card{background:var(--bg-surface);border:1px solid var(--border-line);border-radius:10px;padding:28px 24px;width:100%;max-width:360px;box-shadow:0 8px 24px rgba(15,23,42,0.06)}
.lock-brand{display:flex;align-items:center;gap:10px;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid var(--border-line)}
.lock-title{font-size:20px;font-weight:700;color:var(--text-main);letter-spacing:-0.01em;margin-bottom:4px}
.lock-sub{font-size:12px;color:var(--text-sub);margin-bottom:16px}
.lock-input{width:100%;margin-bottom:10px;padding:9px 11px}
.lock-btn{width:100%;padding:9px 14px}
#lockErro{font-size:12px;color:var(--danger);margin-top:8px;min-height:16px}
#appShell{display:none;width:100%;min-height:100vh}
.sidebar{width:236px;background-color:var(--bg-surface);border-right:1px solid var(--border-line);padding:18px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:20px;flex-shrink:0}
.sidebar-top{display:flex;flex-direction:column;gap:20px}
.sidebar-footer{border-top:1px solid var(--border-line);padding-top:12px;display:flex;flex-direction:column;gap:6px}
.brand{display:flex;align-items:center;gap:10px;padding:0 6px}
.brand-mark{width:32px;height:32px;border-radius:6px;background-color:var(--brand);color:#FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;flex-shrink:0}
.brand-title{font-size:14px;font-weight:700;color:var(--text-main);line-height:1.25}
.nav-section-title{font-size:11px;font-weight:600;color:var(--text-soft);padding:0 10px 6px;text-transform:uppercase;letter-spacing:0.04em}
.nav-btn{width:100%;background:transparent;border:none;color:var(--text-sub);padding:8px 10px;border-radius:6px;display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500;cursor:pointer;text-align:left;transition:background-color 0.15s,color 0.15s;margin-bottom:2px}
.nav-btn:hover{background-color:var(--bg-hover);color:var(--text-main)}
.nav-btn.active{background-color:var(--brand-tint);color:var(--brand);font-weight:600}
.main{flex:1;padding:24px 28px;overflow-x:auto}
.topbar{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:18px;flex-wrap:wrap}
.page-title{font-size:24px;font-weight:700;color:var(--text-main);letter-spacing:-0.015em;line-height:1.2}
.page-subtitle{font-size:12px;color:var(--text-soft);margin-top:4px}
.actions-group{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.btn-primary{background-color:var(--brand);color:#FFFFFF;border:1px solid var(--brand);border-radius:6px;padding:8px 13px;font-size:12px;font-weight:600;cursor:pointer;transition:background-color 0.15s}
.btn-primary:hover{background-color:var(--brand-hover);border-color:var(--brand-hover)}
.btn-secondary{background-color:var(--bg-surface);color:var(--text-main);border:1px solid var(--border-strong);border-radius:6px;padding:8px 13px;font-size:12px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;transition:background-color 0.15s}
.btn-secondary:hover{background-color:var(--bg-hover)}
.btn-proposta{background-color:var(--brand-tint);color:var(--brand);border:1px solid #BFD2EA;border-radius:6px;padding:6px 11px;font-size:11px;font-weight:600;cursor:pointer;transition:0.15s}
.btn-proposta:hover{background-color:var(--brand);color:#FFFFFF;border-color:var(--brand)}
.btn-sair{background-color:var(--bg-surface);color:var(--text-sub);border:1px solid var(--border-line);border-radius:6px;padding:8px 11px;font-size:12px;font-weight:500;cursor:pointer}
.btn-sair:hover{color:var(--danger);border-color:var(--danger-border);background-color:var(--danger-bg)}
.btn-danger-subtle{width:100%;background-color:transparent;color:var(--text-soft);border:1px solid var(--border-line);border-radius:6px;padding:7px 10px;font-size:11px;font-weight:500;cursor:pointer;text-align:center;transition:0.15s}
.btn-danger-subtle:hover{background-color:var(--danger-bg);color:var(--danger);border-color:var(--danger-border)}
.btn-danger-confirm{background-color:var(--danger);color:#FFFFFF;border:none;border-radius:6px;padding:8px 14px;font-size:12px;font-weight:600;cursor:pointer}
.btn-danger-confirm:hover{background-color:#991B1B}
.btn-download-square{width:30px;height:30px;border-radius:6px;border:1px solid var(--border-strong);background-color:var(--bg-muted);color:var(--brand);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:0.15s;flex-shrink:0}
.btn-download-square:hover{background-color:var(--brand);color:#FFFFFF;border-color:var(--brand)}
.filter-card{background-color:var(--bg-surface);border:1px solid var(--border-line);border-radius:8px;padding:12px 14px;display:flex;gap:10px;align-items:center;margin-bottom:16px;flex-wrap:wrap}
.input-light{background-color:var(--bg-surface);border:1px solid var(--border-strong);color:var(--text-main);border-radius:6px;padding:7px 10px;font-size:12px}
.input-light:focus{outline:none;border-color:var(--brand)}
.input-search{flex:1;min-width:240px}
.excel-filter{position:relative;display:inline-block}
.excel-filter-btn{background-color:var(--bg-surface);border:1px solid var(--border-strong);color:var(--text-main);border-radius:6px;padding:7px 11px;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;justify-content:space-between;gap:10px;min-width:180px;max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.excel-filter-btn:hover{border-color:#94A3B8;background-color:var(--bg-muted)}
.excel-filter-menu{position:absolute;top:calc(100% + 6px);right:0;min-width:265px;background-color:var(--bg-surface);border:1px solid var(--border-strong);border-radius:8px;padding:6px;box-shadow:0 12px 28px rgba(15,23,42,0.12);z-index:500;display:none}
.excel-filter-menu.open{display:block}
.excel-filter-item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:5px;font-size:12px;color:var(--text-main);cursor:pointer;user-select:none}
.excel-filter-item-left{display:flex;align-items:center;gap:8px}
.excel-filter-count{font-size:11px;color:var(--text-soft);font-variant-numeric:tabular-nums}
.excel-filter-item:hover{background-color:var(--bg-hover)}
.excel-filter-item input[type="checkbox"]{accent-color:var(--brand);width:14px;height:14px;cursor:pointer}
.excel-filter-divider{height:1px;background:var(--border-line);margin:5px 0}
.kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:16px}
.kpi-box{background-color:var(--bg-surface);border:1px solid var(--border-line);border-radius:8px;padding:13px 15px}
.kpi-label{font-size:11px;font-weight:500;color:var(--text-soft)}
.kpi-val{font-size:19px;font-weight:700;color:var(--text-main);margin-top:5px;font-variant-numeric:tabular-nums}
.kpi-sub{font-size:11px;color:var(--text-soft);margin-top:4px}
.client-group{background-color:var(--bg-surface);border:1px solid var(--border-line);border-radius:8px;margin-bottom:12px;overflow:hidden}
.client-header{background-color:var(--bg-muted);padding:10px 14px;display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:1px solid var(--border-line);flex-wrap:wrap}
.client-name{font-size:13px;font-weight:700;color:var(--text-main)}
.client-meta{font-size:11px;color:var(--text-soft);margin-top:2px}
.table-wrap{width:100%;overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:12px}
.tabela-titulos{white-space:nowrap}
.tabela-acompanhamento th,.tabela-acompanhamento td{padding:8px 10px;vertical-align:middle}
th{text-align:left;padding:8px 10px;font-size:11px;font-weight:600;color:var(--text-sub);border-bottom:1px solid var(--border-line);background-color:var(--bg-muted);white-space:nowrap}
td{padding:8px 10px;border-bottom:1px solid var(--border-line);color:var(--text-main);font-variant-numeric:tabular-nums;vertical-align:middle}
tbody tr:last-child td{border-bottom:none}
tr:hover td{background-color:var(--bg-hover)}
.badge-protesto{background:var(--danger-bg);color:var(--danger);border:1px solid var(--danger-border);padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;white-space:nowrap}
.badge-ok{background:var(--ok-bg);color:var(--ok);border:1px solid var(--ok-border);padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;white-space:nowrap}
.badge-vencida{display:inline-block;margin-left:6px;background:var(--warn
