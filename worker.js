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
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function serialExcelParaISO_(valor) {
  const num = Number(valor);
  if (isNaN(num) || num <= 20000 || num > 80000) return "";
  const utcMs = Date.UTC(1899, 11, 30) + Math.round(num) * 86400000;
  const d = new Date(utcMs);
  const ano = d.getUTCFullYear();
  const mes = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dia = String(d.getUTCDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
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
    return y && m && d ? `${y}-${m}-${d}` : "";
  }

  const txt = String(valor).trim();
  if (!txt || txt === "-" || txt === ".") return "";

  if (/^\d{5}$/.test(txt)) {
    return serialExcelParaISO_(txt);
  }

  const matchBR = txt.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (matchBR) {
    const dia = matchBR[1].padStart(2, "0");
    const mes = matchBR[2].padStart(2, "0");
    const ano = matchBR[3];
    return `${ano}-${mes}-${dia}`;
  }

  const matchISO = txt.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (matchISO) {
    const ano = matchISO[1];
    const mes = matchISO[2].padStart(2, "0");
    const dia = matchISO[3].padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
  }

  return "";
}

function normalizarCodEstab_(cod) {
  if (cod === null || cod === undefined) return "";
  const limpo = String(cod).trim().replace(/^0+/, "");
  return limpo || "0";
}

function parseMoeda_(valor) {
  if (valor === null || valor === undefined) return 0;
  if (typeof valor === "number") return isNaN(valor) ? 0 : Number(valor.toFixed(2));

  let txt = String(valor).trim();
  if (!txt || txt === "-") return 0;

  txt = txt.replace(/R\$/gi, "").replace(/\s+/g, "");

  if (txt.includes(",") && txt.includes(".")) {
    txt = txt.replace(/\./g, "").replace(",", ".");
  } else if (txt.includes(",")) {
    txt = txt.replace(",", ".");
  }

  const num = parseFloat(txt);
  return isNaN(num) ? 0 : Number(num.toFixed(2));
}

function normalizarStatusAntigo_(statusRaw) {
  const txt = String(statusRaw || "").trim().toUpperCase();
  if (!txt) return CONFIG.STATUS_INICIAL;
  if (txt.includes("PAGAMENTO") || txt.includes("RECEBIDO") || txt.includes("BAIXADO") || txt.includes("PAGO")) {
    return "Pagamento recebido";
  }
  if (txt.includes("EM COBRAN") || txt.includes("COBRANÇA")) {
    return "Em cobrança";
  }
  if (txt.includes("INICIAR")) {
    return "Iniciar cobrança";
  }
  return String(statusRaw).trim();
}

function classificarCobranca_(agenteCobrador) {
  const txt = String(agenteCobrador || "").trim().toUpperCase();
  if (!txt) return "Cobrança Externa";

  const ehDevolvidoAssessoria =
    txt.includes("DEVOLVID") &&
    (txt.includes("ASSESSORIA") || txt.includes("LITIGIO") || txt.includes("LITÍGIO") || txt.includes("JURIDICO") || txt.includes("JURÍDICO") || txt.includes("COBRANCA") || txt.includes("COBRANÇA"));
  if (ehDevolvidoAssessoria) {
    return "Devolvidos Assessoria";
  }

  const palavrasExterna = [
    "ASSESSORIA", "LITIGIO", "LITÍGIO", "JUDICIAL",
    "CONCORDATA", "HOLD BRASIL", "DRA PAOLA", "ADVOG", "JURIDICO", "JURÍDICO"
  ];
  if (palavrasExterna.some((p) => txt.includes(p))) {
    return "Cobrança Externa";
  }

  const ehContaCorrente = /^CC\b/.test(txt);
  const palavrasBanco = [
    "BANCO", "SANTANDER", "ITAU", "ITAÚ", "BRADESCO",
    "CAIXA", "SAFRA", "SICOOB", "SICREDI", "BTG",
    "INTER", "BANRISUL", "CITIBANK", "DAYCOVAL", "ORIGINAL", "VOTORANTIM"
  ];

  const ehBanco = palavrasBanco.some((b) => txt.includes(b));
  return (ehContaCorrente || ehBanco) ? "Cobrança Interna" : "Cobrança Externa";
}

function calcularAtrasoEAgings_(vencimentoISO, dataCorteISO) {
  const corte = normalizarDataISO_(dataCorteISO) || getHojeISO_();
  const venc = normalizarDataISO_(vencimentoISO);

  if (!venc) {
    return {
      dataCorte: corte,
      diasEmAberto: 0,
      aging: "Sem vencimento"
    };
  }

  const dCorte = new Date(`${corte}T00:00:00Z`);
  const dVenc = new Date(`${venc}T00:00:00Z`);
  const diffMs = dCorte.getTime() - dVenc.getTime();
  const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  let aging = "";
  if (dias <= 0) {
    aging = "00. A vencer / Vence hoje";
  } else if (dias <= 30) {
    aging = "01. Vencidos até 30 dias";
  } else {
    const faixaNum = Math.ceil(dias / 30);
    const inicio = (faixaNum - 1) * 30 + 1;
    const fim = faixaNum * 30;
    const prefixo = String(faixaNum).padStart(2, "0");
    aging = `${prefixo}. Vencidos de ${inicio} a ${fim} dias`;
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
  return `${cod}|${nome}`;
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
    const chave = `${normalizarCodEstab_(t.codEstab)}|${String(t.fatura || "").trim().toUpperCase()}`;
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
    const chave = `${codEstab}|${fatura.toUpperCase()}`;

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
      descricao: `Base Protesto importada em ${formatarDataBR_(hojeISO)}: ${adicionados} título(s) incluído(s) (${jaExistentes} atualizado(s)/existente(s)).`,
      titulosDetalhe: []
    });
  }

  sincronizarAcompanhamentoClientes_(data);
  return {
    sucesso: true,
    adicionados: adicionados,
    jaExistentes: jaExistentes,
    totalBase: data.titulos.length
  };
}

function limparLinhasPlanilha_(linhasMatriz) {
  if (!Array.isArray(linhasMatriz) || linhasMatriz.length === 0) return [];

  const titulosLimpos = [];
  let ultimoTitulo = null;

  for (let i = 0; i < linhasMatriz.length; i++) {
    const row = linhasMatriz[i];
    if (!row || !Array.isArray(row)) continue;

    const codEstabRaw = row[0];
    const codCliente = String(row[2] || "").trim();
    const cliente = String(row[3] || "").trim();
    const nroDocumento = String(row[6] || "").trim();
    const nroDocOrigem = String(row[7] || "").trim();
    const agenteCobrador = String(row[8] || "").trim();
    const emissaoISO = normalizarDataISO_(row[10]);
    const vencimentoISO = normalizarDataISO_(row[11]);
    const valorTitulo = parseMoeda_(row[14]);
    const valorRecebido = parseMoeda_(row[17]);
    const saldoAReceber = parseMoeda_(row[18]);

    if (String(codEstabRaw || "").trim().toLowerCase() === "cod estab") {
      continue;
    }

    const codEstab = normalizarCodEstab_(codEstabRaw);
    const temLinhaPrincipal = Boolean(codEstabRaw && String(codEstabRaw).trim() !== "" && nroDocumento !== "");

    if (temLinhaPrincipal) {
      const nfs = nroDocOrigem ? [nroDocOrigem] : [];
      ultimoTitulo = {
        codEstab: codEstab,
        codCliente: codCliente,
        cliente: cliente,
        fatura: nroDocumento,
        nfs: nfs,
        nfTexto: nfs.join(" / "),
        agenteCobrador: agenteCobrador,
        tipoCobranca: classificarCobranca_(agenteCobrador),
        emissao: emissaoISO,
        vencimento: vencimentoISO,
        valorTitulo: valorTitulo,
        valorRecebido: valorRecebido,
        saldoAReceber: saldoAReceber
      };
      titulosLimpos.push(ultimoTitulo);
    } else if (ultimoTitulo && nroDocOrigem && nroDocOrigem.toLowerCase() !== "nro doc origem") {
      if (!ultimoTitulo.nfs.includes(nroDocOrigem)) {
        ultimoTitulo.nfs.push(nroDocOrigem);
        ultimoTitulo.nfTexto = ultimoTitulo.nfs.join(" / ");
      }
    }
  }

  return titulosLimpos;
}

function importarTitulosERPLimpos_(data, listaTitulosLimpos, registrarLogFinal, encerrarLote, chavesCompletas) {
  if (!Array.isArray(listaTitulosLimpos)) {
    return { sucesso: false, adicionados: 0, jaExistentes: 0, transferidos: 0, baixadosPagos: 0, totalBase: 0 };
  }

  const hojeISO = getHojeISO_();
  const agoraBR = getAgoraBR_();

  const mapaExistentes = {};
  data.titulos.forEach((t) => {
    const chave = `${normalizarCodEstab_(t.codEstab)}|${String(t.fatura || "").trim().toUpperCase()}`;
    mapaExistentes[chave] = t;
  });

  const chavesNoRelatorioNovo = {};
  if (Array.isArray(chavesCompletas)) {
    chavesCompletas.forEach((ch) => {
      const k = String(ch || "").trim().toUpperCase();
      if (k) chavesNoRelatorioNovo[k] = true;
    });
  }

  let adicionados = 0;
  let jaExistentes = 0;
  const detalhesTransferidos = [];
  const detalhesDevolvidos = [];
  const detalhesPagos = [];

  listaTitulosLimpos.forEach((item, idx) => {
    const codEstab = normalizarCodEstab_(item.codEstab);
    const fatura = String(item.fatura || "").trim();
    if (!codEstab || !fatura) return;

    const chave = `${codEstab}|${fatura.toUpperCase()}`;
    chavesNoRelatorioNovo[chave] = true;

    const novoAgente = String(item.agenteCobrador || "").trim();
    const novaCarteira = classificarCobranca_(novoAgente);
    const valorTit = parseMoeda_(item.valorTitulo);
    const valorRec = parseMoeda_(item.valorRecebido);
    const saldoRaw = parseMoeda_(item.saldoAReceber);
    const saldoFinal = saldoRaw > 0 ? saldoRaw : Math.max(0, Number((valorTit - valorRec).toFixed(2)));

    if (mapaExistentes[chave]) {
      const existente = mapaExistentes[chave];
      const carteiraAnterior = classificarCobranca_(existente.agenteCobrador);

      if (novoAgente) existente.agenteCobrador = novoAgente;
      existente.tipoCobranca = novaCarteira;
      if (item.nfTexto) existente.nf = String(item.nfTexto).trim();
      if (item.cliente) existente.cliente = String(item.cliente).trim();
      if (item.codCliente) existente.codCliente = String(item.codCliente).trim();

      if (carteiraAnterior === "Cobrança Interna" && novaCarteira === "Cobrança Externa") {
        existente.dataTransferenciaExterna = hojeISO;
        detalhesTransferidos.push(montarRegistroDetalhe_(existente, "Transferido para Cobrança Externa"));
      }
      if (carteiraAnterior === "Cobrança Externa" && novaCarteira === "Devolvidos Assessoria") {
        existente.dataDevolucaoAssessoria = hojeISO;
        detalhesDevolvidos.push(montarRegistroDetalhe_(existente, "Devolvido pela Assessoria"));
      }

      if (existente.status !== "Pagamento recebido") {
        if (valorTit > 0) existente.valorTitulo = valorTit;
        existente.valorRecebido = valorRec;
        existente.saldoAReceber = saldoFinal;
      }

      jaExistentes++;
    } else {
      const novoTitulo = {
        id: `${codEstab}_${fatura}_${Date.now()}_${idx}`,
        codEstab: codEstab,
        codCliente: String(item.codCliente || "").trim(),
        cliente: String(item.cliente || "").trim(),
        fatura: fatura,
        nf: String(item.nfTexto || "").trim(),
        agenteCobrador: novoAgente,
        tipoCobranca: novaCarteira,
        situacaoTitulo: "PROTES - PROTESTO",
        emissao: normalizarDataISO_(item.emissao),
        vencimento: normalizarDataISO_(item.vencimento),
        valorTitulo: valorTit,
        valorRecebido: valorRec,
        saldoAReceber: saldoFinal,
        protestado: true,
        status: CONFIG.STATUS_INICIAL,
        dataPagamento: "",
        nroCanhoto: CONFIG.CANHOTO_INICIAL,
        followUpInclusaoBase: hojeISO,
        dataEfetivaProtesto: "",
        novoNaBase: true
      };

      data.titulos.push(novoTitulo);
      mapaExistentes[chave] = novoTitulo;
      adicionados++;
    }
  });

  if (encerrarLote !== false) {
    data.titulos.forEach((t) => {
      const chave = `${normalizarCodEstab_(t.codEstab)}|${String(t.fatura || "").trim().toUpperCase()}`;
      const carteiraAtual = classificarCobranca_(t.agenteCobrador);
      t.tipoCobranca = carteiraAtual;
      if (t.status !== "Pagamento recebido" && !chavesNoRelatorioNovo[chave]) {
        t.status = "Pagamento recebido";
        t.valorRecebido = Number(t.valorTitulo || 0);
        t.saldoAReceber = 0;
        t.dataPagamento = hojeISO;
        const rotuloOrigem = carteiraAtual === "Cobrança Interna"
          ? "Pago (Cobrança Interna - ausente no relatório)"
          : (carteiraAtual === "Devolvidos Assessoria"
            ? "Pago (Devolvidos Assessoria - ausente no relatório)"
            : "Pago (Assessoria / Externa - ausente no relatório)");
        detalhesPagos.push(montarRegistroDetalhe_(t, rotuloOrigem));
      }
    });
  }

  const ts = Date.now();

  if (detalhesTransferidos.length > 0) {
    data.historico.unshift({
      id: "log_transf_" + ts,
      dataHora: agoraBR,
      tipo: "Transferência p/ Externa",
      descricao: `Em ${formatarDataBR_(hojeISO)} foram transferidos para cobrança externa ${detalhesTransferidos.length} título(s).`,
      titulosDetalhe: detalhesTransferidos
    });
  }

  if (detalhesDevolvidos.length > 0) {
    data.historico.unshift({
      id: "log_dev_" + ts,
      dataHora: agoraBR,
      tipo: "Devolução da Assessoria",
      descricao: `Em ${formatarDataBR_(hojeISO)} foram devolvidos pela assessoria ${detalhesDevolvidos.length} título(s).`,
      titulosDetalhe: detalhesDevolvidos
    });
  }

  if (detalhesPagos.length > 0) {
    data.historico.unshift({
      id: "log_pago_" + ts,
      dataHora: agoraBR,
      tipo: "Pagamento Identificado",
      descricao: `Em ${formatarDataBR_(hojeISO)} foram marcados como Pagamento recebido (saldo zerado, data pagamento ${formatarDataBR_(hojeISO)}) ${detalhesPagos.length} título(s).`,
      titulosDetalhe: detalhesPagos
    });
  }

  if (registrarLogFinal !== false && (adicionados > 0 || jaExistentes > 0 || detalhesTransferidos.length > 0 || detalhesPagos.length > 0)) {
    data.historico.unshift({
      id: "log_erp_" + ts,
      dataHora: agoraBR,
      tipo: "Atualização da base",
      descricao: `Relatório novo processado em ${formatarDataBR_(hojeISO)}: ${adicionados} incluído(s), ${jaExistentes} atualizado(s), ${detalhesTransferidos.length} transferido(s) p/ externa e ${detalhesPagos.length} marcado(s) como pago.`,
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
      descricao: `Estab ${atual.codEstab} | ${atual.cliente || "Sem cliente"} (Fatura ${atual.fatura || "-"} / NF-e ${atual.nf || "-"}): ${statusAnterior} -> ${atual.status}`,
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
.badge-vencida{display:inline-block;margin-left:6px;background:var(--warn-bg);color:var(--danger);border:1px solid var(--warn-border);padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;white-space:nowrap}
.celula-proposta-vencida{background-color:var(--danger-bg)!important;border-left:3px solid var(--danger)}
.linha-novo-titulo td{background-color:#FEF9C3!important}
.linha-novo-titulo:hover td{background-color:#FEF08A!important}
.badge-novo{display:inline-block;margin-left:6px;background:#FEF08A;color:#854D0E;border:1px solid #FACC15;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700;white-space:nowrap}
.hist-textarea{width:100%;min-width:260px;min-height:42px;background:var(--bg-surface);color:var(--text-main);border:1px solid var(--border-strong);border-radius:5px;padding:6px 8px;font-size:11px;font-family:inherit;resize:vertical;line-height:1.35}
.hist-textarea:focus{outline:none;border-color:var(--brand)}
.mini-input,.mini-select{background:var(--bg-surface);color:var(--text-main);border:1px solid var(--border-strong);border-radius:5px;padding:4px 7px;font-size:11px}
.mini-input:focus,.mini-select:focus{outline:none;border-color:var(--brand)}
.modal-backdrop{position:fixed;inset:0;background:rgba(15,23,42,0.45);display:none;align-items:center;justify-content:center;z-index:1000;padding:16px}
.modal-box{background:var(--bg-surface);border:1px solid var(--danger-border);border-radius:10px;max-width:440px;width:100%;padding:20px;box-shadow:0 16px 36px rgba(15,23,42,0.18)}
.modal-title{font-size:15px;font-weight:700;color:var(--danger);margin-bottom:8px}
.modal-text{font-size:12px;color:var(--text-sub);line-height:1.5;margin-bottom:12px}
.modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
.toast{position:fixed;bottom:18px;right:18px;background:var(--bg-surface);border:1px solid var(--brand);border-left:4px solid var(--brand);color:var(--text-main);padding:10px 15px;border-radius:6px;font-size:12px;font-weight:500;display:none;z-index:1200;box-shadow:0 8px 24px rgba(15,23,42,0.14)}

/* Modal Proposta */
.prop-backdrop{position:fixed;inset:0;background:rgba(15,23,42,0.52);display:none;align-items:center;justify-content:center;z-index:1150;padding:16px;overflow-y:auto}
.prop-modal{background:var(--bg-surface);border:1px solid var(--border-strong);border-radius:10px;width:100%;max-width:1060px;max-height:92vh;overflow-y:auto;padding:22px;box-shadow:0 20px 44px rgba(15,23,42,0.22)}
.prop-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--border-line);margin-bottom:14px}
.prop-grid-params{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;background:var(--bg-muted);border:1px solid var(--border-line);border-radius:8px;padding:12px;margin-bottom:14px}
.prop-field label{display:block;font-size:10px;font-weight:600;color:var(--text-sub);text-transform:uppercase;margin-bottom:4px}
.prop-field input,.prop-field select{width:100%;padding:6px 8px;border:1px solid var(--border-strong);border-radius:5px;font-size:12px;background:var(--bg-surface);color:var(--text-main)}
.prop-two-col{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:14px;margin-top:14px}
.prop-card{border:1px solid var(--border-line);border-radius:8px;padding:12px 14px;background:var(--bg-surface)}
.prop-card-title{font-size:12px;font-weight:700;color:var(--brand);margin-bottom:8px;display:flex;justify-content:space-between;align-items:center}
.prop-resumo-bar{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin-bottom:12px}
.prop-mini-kpi{background:var(--bg-muted);border:1px solid var(--border-line);border-radius:6px;padding:8px 10px}
.prop-mini-kpi span{display:block;font-size:10px;color:var(--text-soft)}
.prop-mini-kpi strong{font-size:14px;color:var(--text-main)}
.email-box{width:100%;min-height:180px;font-family:inherit;font-size:12px;line-height:1.45;padding:10px;border:1px solid var(--border-strong);border-radius:6px;background:var(--bg-muted);color:var(--text-main);resize:vertical}
.warn-entrada{background:var(--danger-bg);color:var(--danger);border:1px solid var(--danger-border);border-radius:6px;padding:7px 10px;font-size:11px;margin-top:6px;display:none}

.painel-section{background:var(--bg-surface);border:1px solid var(--border-line);border-radius:8px;padding:16px 18px;margin-bottom:16px}
.painel-section-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;flex-wrap:wrap;border-bottom:1px solid var(--border-line);padding-bottom:10px}
.painel-section-title{font-size:15px;font-weight:700;color:var(--text-main)}
.painel-section-sub{font-size:11px;color:var(--text-soft);margin-top:2px}
.painel-cards-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:12px}
.painel-card{background:var(--bg-muted);border:1px solid var(--border-line);border-radius:8px;padding:12px 14px;transition:0.15s;cursor:pointer;position:relative}
.painel-card:hover{border-color:var(--brand);background:var(--brand-tint)}
.painel-card.ativo{border-color:var(--brand);background:var(--brand-tint);box-shadow:0 0 0 1px var(--brand)}
.painel-card-top{display:flex;justify-content:space-between;align-items:center;gap:6px}
.painel-card-label{font-size:11px;font-weight:600;color:var(--text-sub);text-transform:uppercase;letter-spacing:0.02em}
.painel-card-val{font-size:18px;font-weight:700;color:var(--text-main);margin-top:6px;font-variant-numeric:tabular-nums}
.painel-card-meta{font-size:11px;color:var(--text-soft);margin-top:4px}
.painel-two-col{display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:14px;margin-bottom:16px}
.painel-drill{margin-top:14px;border:1px solid var(--border-strong);border-radius:8px;overflow:hidden;background:var(--bg-surface)}
.painel-drill-head{background:var(--brand-tint);padding:9px 14px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--border-line);font-size:12px;font-weight:600;color:var(--brand)}
.bar-track{width:100%;height:7px;background:#E2E8F0;border-radius:4px;overflow:hidden;margin-top:4px}
.bar-fill{height:100%;background:var(--brand);border-radius:4px}
@media(max-width:768px){#appShell.ativo{flex-direction:column}.sidebar{width:100%;border-right:none;border-bottom:1px solid var(--border-line)}.main{padding:16px 14px}.prop-two-col{grid-template-columns:1fr}}
</style>
</head>
<body>
<div id="lockScreen">
  <div class="lock-card">
    <div class="lock-brand"><div class="brand-mark">GC</div><div class="brand-title">Controle de Cobrança</div></div>
    <h2 class="lock-title">Acesso restrito</h2>
    <div class="lock-sub">Informe a senha de acesso para carregar os dados salvos na nuvem.</div>
    <input type="password" id="inputSenha" class="input-light lock-input" placeholder="Digite a senha" onkeydown="if(event.key==='Enter')entrarComSenha()" />
    <button type="button" id="btnEntrar" class="btn-primary lock-btn" onclick="entrarComSenha()">Entrar</button>
    <div id="lockErro"></div>
  </div>
</div>
<div id="appShell">
  <aside class="sidebar">
    <div class="sidebar-top">
      <div class="brand"><div class="brand-mark">GC</div><div><div class="brand-title">Controle de Cobrança</div></div></div>
      <div>
        <div class="nav-section-title">Operação</div>
        <button type="button" class="nav-btn" id="btn-painel" onclick="mudarAba('painel')">Painel</button>
        <button type="button" class="nav-btn active" id="btn-interna" onclick="mudarAba('interna')">Cobrança Interna</button>
        <button type="button" class="nav-btn" id="btn-externa" onclick="mudarAba('externa')">Cobrança Externa</button>
        <button type="button" class="nav-btn" id="btn-devolvidos" onclick="mudarAba('devolvidos')">Devolvidos Assessoria</button>
        <button type="button" class="nav-btn" id="btn-cobranca-hist" onclick="mudarAba('cobranca_hist')">Histórico de cobrança</button>
        <button type="button" class="nav-btn" id="btn-historico" onclick="mudarAba('historico')">Atualização da base</button>
      </div>
    </div>
    <div class="sidebar-footer">
      <div class="nav-section-title" style="padding:0;">Manutenção</div>
      <button type="button" class="btn-danger-subtle" onclick="abrirModalLimparBase()">Limpar base</button>
    </div>
  </aside>
  <main class="main">
    <div class="topbar">
      <div>
        <h1 class="page-title" id="tituloPagina">Cobrança Interna (Bancos)</h1>
        <div class="page-subtitle" id="subtituloCorte">Data corte: carregando...</div>
      </div>
      <div class="actions-group">
        <button type="button" class="btn-secondary" onclick="document.getElementById('arquivoAntigo').click()">1. Importar Base Protesto (Interna)</button>
        <input type="file" id="arquivoAntigo" accept=".xls,.xlsx,.xlsm,.csv,.txt" style="display:none" onchange="lerFicheiroPlanilha(event, 'ANTIGA')" />
        <button type="button" class="btn-secondary" onclick="document.getElementById('arquivoERP').click()">2. Importar Planilha ERP (Novos)</button>
        <input type="file" id="arquivoERP" accept=".xls,.xlsx,.xlsm,.csv,.txt" style="display:none" onchange="lerFicheiroPlanilha(event, 'ERP')" />
        <button type="button" class="btn-primary" onclick="exportarFechamentoXLS()">Exportar fechamento (.XLS)</button>
        <button type="button" class="btn-sair" onclick="sairSessao()">Sair</button>
      </div>
    </div>
    <div class="kpi-grid" id="kpisArea"></div>
    <div class="filter-card" id="filtrosArea">
      <input type="text" id="campoBusca" class="input-light input-search" placeholder="Buscar por cliente, código, fatura ou NF-e..." oninput="renderizar()" />
      <div class="excel-filter" id="filtroClienteContainer">
        <button type="button" class="excel-filter-btn" id="btnFiltroCliente" onclick="alternarMenuFiltro('menuFiltroCliente', event)"><span id="labelFiltroCliente">Clientes: Todos</span><span>▾</span></button>
        <div class="excel-filter-menu" id="menuFiltroCliente" onclick="event.stopPropagation()" style="min-width:300px;max-height:360px;overflow-y:auto;">
          <input type="text" id="buscaFiltroCliente" class="input-light" style="width:100%;margin-bottom:6px;padding:5px 8px;font-size:11px;" placeholder="Pesquisar cliente..." oninput="filtrarListaOpcoesCliente()" />
          <label class="excel-filter-item" style="font-weight:600;"><span class="excel-filter-item-left"><input type="checkbox" id="chkClienteTodos" checked onchange="alternarTodosClientes(this.checked)" /><span>(Selecionar Tudo)</span></span></label>
          <div class="excel-filter-divider"></div><div id="listaOpcoesCliente"></div>
        </div>
      </div>
      <div class="excel-filter" id="filtroEstabContainer">
        <button type="button" class="excel-filter-btn" id="btnFiltroEstab" onclick="alternarMenuFiltro('menuFiltroEstab', event)"><span id="labelFiltroEstab">Filiais: Todas</span><span>▾</span></button>
        <div class="excel-filter-menu" id="menuFiltroEstab" onclick="event.stopPropagation()">
          <label class="excel-filter-item" style="font-weight:600;"><span class="excel-filter-item-left"><input type="checkbox" id="chkEstabTodos" checked onchange="alternarTodosEstabs(this.checked)" /><span>(Selecionar Tudo)</span></span></label>
          <div class="excel-filter-divider"></div><div id="listaOpcoesEstab"></div>
        </div>
      </div>
      <div class="excel-filter" id="filtroStatusContainer">
        <button type="button" class="excel-filter-btn" id="btnFiltroStatus" onclick="alternarMenuFiltro('menuFiltroStatus', event)"><span id="labelFiltroStatus">Status Título: Geral</span><span>▾</span></button>
        <div class="excel-filter-menu" id="menuFiltroStatus" onclick="event.stopPropagation()">
          <label class="excel-filter-item" style="font-weight:600;"><span class="excel-filter-item-left"><input type="checkbox" id="chkStatusTodos" checked onchange="alternarTodosStatus(this.checked)" /><span>(Selecionar Tudo)</span></span></label>
          <div class="excel-filter-divider"></div>
          <label class="excel-filter-item"><span class="excel-filter-item-left"><input type="checkbox" class="chk-status-item" value="Em cobrança" checked onchange="aoAlterarStatusItem()" /><span>Em cobrança</span></span></label>
          <label class="excel-filter-item"><span class="excel-filter-item-left"><input type="checkbox" class="chk-status-item" value="Iniciar cobrança" checked onchange="aoAlterarStatusItem()" /><span>Iniciar cobrança</span></span></label>
          <label class="excel-filter-item"><span class="excel-filter-item-left"><input type="checkbox" class="chk-status-item" value="Pagamento recebido" checked onchange="aoAlterarStatusItem()" /><span>Pagamento recebido</span></span></label>
        </div>
      </div>
      <div class="excel-filter" id="filtroHistStatusContainer">
        <button type="button" class="excel-filter-btn" id="btnFiltroHistStatus" onclick="alternarMenuFiltro('menuFiltroHistStatus', event)"><span id="labelFiltroHistStatus">Cobrança: Todos</span><span>▾</span></button>
        <div class="excel-filter-menu" id="menuFiltroHistStatus" onclick="event.stopPropagation()">
          <label class="excel-filter-item" style="font-weight:600;"><span class="excel-filter-item-left"><input type="checkbox" id="chkHistStatusTodos" checked onchange="alternarTodosHistStatus(this.checked)" /><span>(Selecionar Tudo)</span></span></label>
          <div class="excel-filter-divider"></div>
          <label class="excel-filter-item"><span class="excel-filter-item-left"><input type="checkbox" class="chk-hist-status-item" value="Em cobrança" checked onchange="aoAlterarHistStatusItem()" /><span>Em cobrança</span></span><span class="excel-filter-count" id="cntHistEmCobranca">0</span></label>
          <label class="excel-filter-item"><span class="excel-filter-item-left"><input type="checkbox" class="chk-hist-status-item" value="Cliente inacessível" checked onchange="aoAlterarHistStatusItem()" /><span>Cliente inacessível</span></span><span class="excel-filter-count" id="cntHistInacessivel">0</span></label>
          <label class="excel-filter-item"><span class="excel-filter-item-left"><input type="checkbox" class="chk-hist-status-item" value="Não pagou proposta" checked onchange="aoAlterarHistStatusItem()" /><span>Não pagou proposta</span></span><span class="excel-filter-count" id="cntHistNaoPagou">0</span></label>
        </div>
      </div>
    </div>
    <div id="conteudoDinamico"><div class="client-group" style="padding:16px;color:#64748B;">Carregando dados...</div></div>
  </main>
</div>

<!-- Modal Gerar Proposta + E-mail -->
<div class="prop-backdrop" id="modalProposta" onclick="if(event.target===this)fecharModalProposta()">
  <div class="prop-modal" onclick="event.stopPropagation()">
    <div class="prop-head">
      <div>
        <h2 style="font-size:17px;font-weight:700;color:var(--text-main);" id="propTituloCliente">Simulação de Proposta</h2>
        <div style="font-size:11px;color:var(--text-soft);margin-top:2px;">Somente títulos em Banco (Cobrança Interna) em aberto · Marque o(s) título(s) a negociar</div>
      </div>
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn-secondary" onclick="resetarParametrosProposta()">Resetar (Isenção = NÃO)</button>
        <button type="button" class="btn-sair" onclick="fecharModalProposta()">Fechar ✕</button>
      </div>
    </div>

    <!-- Parâmetros editáveis -->
    <div class="prop-grid-params">
      <div class="prop-field">
        <label>Data da Proposta / Cálculo</label>
        <input type="date" id="propDataRef" onchange="recalcularProposta()" />
      </div>
      <div class="prop-field">
        <label>Taxa a.m. (%)</label>
        <input type="number" step="0.01" id="propTaxaAM" value="2.00" oninput="aoMudarTaxaAM()" />
      </div>
      <div class="prop-field">
        <label>Taxa a.d. (%)</label>
        <input type="number" step="0.01" id="propTaxaAD" value="0.07" oninput="recalcularProposta()" />
      </div>
      <div class="prop-field">
        <label>Tarifa Padrão Título (R$)</label>
        <input type="number" step="0.01" id="propTarifaPadrao" value="5.50" oninput="aplicarTarifaPadraoNosTitulos()" />
      </div>
      <div class="prop-field">
        <label>Isentar Juros</label>
        <select id="propIsentarJuros" onchange="recalcularProposta()">
          <option value="NAO" selected>NÃO</option>
          <option value="SIM">SIM</option>
        </select>
      </div>
      <div class="prop-field">
        <label>Isentar Tarifas</label>
        <select id="propIsentarTarifas" onchange="recalcularProposta()">
          <option value="NAO" selected>NÃO</option>
          <option value="SIM">SIM</option>
        </select>
      </div>
      <div class="prop-field">
        <label>Isentar Taxa Cartório</label>
        <select id="propIsentarCartorio" onchange="recalcularProposta()">
          <option value="NAO" selected>NÃO</option>
          <option value="SIM">SIM</option>
        </select>
      </div>
      <div class="prop-field">
        <label>Nº de Parcelas (sem limite)</label>
        <input type="number" min="1" step="1" id="propNumParcelas" value="1" oninput="recalcularProposta()" />
      </div>
      <div class="prop-field">
        <label>Periodicidade</label>
        <select id="propPeriodicidadeSel" onchange="aoMudarPeriodicidade()">
          <option value="7">Semanal (7 dias)</option>
          <option value="10">10 em 10 dias</option>
          <option value="15">15 em 15 dias</option>
          <option value="20">20 em 20 dias</option>
          <option value="25">25 em 25 dias</option>
          <option value="30" selected>30 em 30 dias</option>
          <option value="CUSTOM">Personalizada (dias)</option>
        </select>
      </div>
      <div class="prop-field" id="propDiasCustomWrap" style="display:none;">
        <label>Dias entre parcelas</label>
        <input type="number" min="1" step="1" id="propDiasCustom" value="7" oninput="recalcularProposta()" />
      </div>
      <div class="prop-field">
        <label>Vencimento 1ª Parcela</label>
        <input type="date" id="propVenc1Parc" onchange="recalcularProposta()" />
      </div>
      <div class="prop-field">
        <label>Valor da Entrada (R$ - cole aqui)</label>
        <input type="text" id="propEntradaValor" placeholder="Ex: 192,29" oninput="recalcularProposta()" />
      </div>
    </div>
    <div class="warn-entrada" id="propAvisoEntrada"></div>

    <!-- Seleção individual de títulos internos -->
    <div class="prop-card">
      <div class="prop-card-title">
        <span>Títulos Internos em Banco (Selecione quais o cliente vai pagar)</span>
        <span style="display:flex;gap:6px;">
          <button type="button" class="mini-select" onclick="marcarTodosTitulosProposta(true)">Marcar todos</button>
          <button type="button" class="mini-select" onclick="marcarTodosTitulosProposta(false)">Desmarcar todos</button>
        </span>
      </div>
      <div class="table-wrap">
        <table class="tabela-titulos">
          <thead>
            <tr>
              <th style="width:36px;">Sel.</th>
              <th>Filial</th>
              <th>Fatura</th>
              <th>NF-e</th>
              <th>Agente Cobrador</th>
              <th>Vencimento</th>
              <th style="text-align:right;">Saldo Base</th>
              <th style="text-align:right;">Atraso (d)</th>
              <th style="text-align:right;">Juros</th>
              <th style="text-align:right;">Tarifas (edit.)</th>
              <th style="text-align:right;">Hold (edit.)</th>
              <th style="text-align:right;">Cartório (edit.)</th>
              <th style="text-align:right;">Total Título</th>
            </tr>
          </thead>
          <tbody id="propListaTitulosBody"></tbody>
        </table>
      </div>
    </div>

    <!-- Resumo + Prévia + E-mail -->
    <div class="prop-two-col">
      <div class="prop-card">
        <div class="prop-card-title"><span>Prévia da Proposta (Juros na Entrada)</span></div>
        <div class="prop-resumo-bar">
          <div class="prop-mini-kpi"><span>Saldo Selecionado</span><strong id="sumSaldoSel">R$ 0,00</strong></div>
          <div class="prop-mini-kpi"><span>Juros + Tarifas/Taxas</span><strong id="sumEncargos">R$ 0,00</strong></div>
          <div class="prop-mini-kpi"><span>Total Geral</span><strong id="sumTotalGeral">R$ 0,00</strong></div>
          <div class="prop-mini-kpi"><span>Entrada c/ Encargos</span><strong id="sumEntradaComJuros">R$ 0,00</strong></div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Condição</th>
                <th>Vencimento (editável)</th>
                <th style="text-align:right;">Valor</th>
              </tr>
            </thead>
            <tbody id="propPreviaBody"></tbody>
          </table>
        </div>
      </div>

      <div class="prop-card">
        <div class="prop-card-title">
          <span>E-mail da Proposta</span>
          <span style="display:flex;gap:6px;">
            <button type="button" class="btn-secondary" style="padding:4px 9px;font-size:11px;" onclick="copiarEmailProposta()">Copiar E-mail</button>
            <button type="button" class="btn-primary" style="padding:4px 9px;font-size:11px;" onclick="abrirMailtoProposta()">Abrir E-mail</button>
          </span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div class="prop-field" style="margin:0;">
            <label>Para (E-mail do cliente)</label>
            <input type="text" id="propEmailPara" placeholder="cliente@empresa.com.br" oninput="atualizarTextoEmailProposta()" />
          </div>
          <div class="prop-field" style="margin:0;">
            <label>Assunto</label>
            <input type="text" id="propEmailAssunto" oninput="atualizarTextoEmailProposta()" />
          </div>
        </div>
        <textarea id="propEmailCorpo" class="email-box" readonly></textarea>
      </div>
    </div>
  </div>
</div>

<div class="modal-backdrop" id="modalLimparBase">
  <div class="modal-box">
    <div class="modal-title">Atenção: apagar toda a base?</div>
    <div class="modal-text">Esta ação removerá todos os títulos, acompanhamentos e registros de atualização salvos na nuvem.<br><br>Para confirmar que você não clicou sem querer, digite <strong>LIMPAR</strong> abaixo:</div>
    <input type="text" id="inputConfirmarLimpar" class="input-light" style="width:100%;" placeholder="Digite LIMPAR para confirmar" oninput="validarDigitacaoLimpar()" />
    <div class="modal-actions">
      <button type="button" class="btn-secondary" onclick="fecharModalLimparBase()">Cancelar</button>
      <button type="button" class="btn-danger-confirm" id="btnConfirmarLimpar" onclick="executarLimpezaConfirmada()" disabled style="opacity:0.45;cursor:not-allowed;">Confirmar e limpar base</button>
    </div>
  </div>
</div>
<div class="toast" id="toastBox"></div>
<script>
var OPCOES_STATUS_FIXAS=['Em cobrança','Iniciar cobrança','Pagamento recebido'];
var OPCOES_HIST_STATUS_FIXAS=['Em cobrança','Cliente inacessível','Não pagou proposta'];
var SENHA_SESSAO='';
var ESTADO={hojeISO:'',hojeFormatado:'',titulos:[],acompanhamentoClientes:[],historico:[],abaAtiva:'interna',statusSelecionados:OPCOES_STATUS_FIXAS.slice(),histStatusSelecionados:OPCOES_HIST_STATUS_FIXAS.slice(),estabsSelecionados:null,clientesSelecionados:null,painelAnoInterna:'TODOS',painelMesInterna:'TODOS',painelAnoExterna:'TODOS',painelMesExterna:'TODOS',painelDrillInterna:'',painelDrillExterna:''};
var PROP_STATE={chaveCliente:'',nomeCliente:'',codCliente:'',itens:[],vencimentosEditados:{}};
window.onerror=function(msg,url,line){mostrarToast('Erro na tela (linha '+line+'): '+msg)};
document.addEventListener('click',function(){fecharTodosMenusFiltro()});
function apiPost(acao,payload){
  var corpo=Object.assign({acao:acao},payload||{});
  return fetch('/api/db',{method:'POST',headers:{'Content-Type':'application/json','x-senha':SENHA_SESSAO,'cache-control':'no-store'},body:JSON.stringify(corpo)}).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||'Falha na comunicação com o servidor.');return d})});
}
function entrarComSenha(){
  var el=document.getElementById('inputSenha');var err=document.getElementById('lockErro');var btn=document.getElementById('btnEntrar');
  var s=(el.value||'').trim();if(!s){err.textContent='Digite a senha para entrar.';el.focus();return}
  err.textContent='';btn.disabled=true;btn.textContent='Verificando...';SENHA_SESSAO=s;
  apiPost('obterDadosApp',{}).then(function(res){
    el.value='';btn.disabled=false;btn.textContent='Entrar';
    document.getElementById('lockScreen').style.display='none';
    var shell=document.getElementById('appShell');shell.style.display='flex';shell.classList.add('ativo');
    aplicarDadosCarregados(res);
  }).catch(function(e){
    SENHA_SESSAO='';btn.disabled=false;btn.textContent='Entrar';
    err.textContent=e.message||'Senha incorreta.';el.focus();
  });
}
function sairSessao(){
  SENHA_SESSAO='';
  ESTADO.titulos=[];ESTADO.acompanhamentoClientes=[];ESTADO.historico=[];ESTADO.estabsSelecionados=null;ESTADO.clientesSelecionados=null;
  var shell=document.getElementById('appShell');shell.classList.remove('ativo');shell.style.display='none';
  document.getElementById('lockErro').textContent='';
  document.getElementById('lockScreen').style.display='flex';
  var inp=document.getElementById('inputSenha');inp.value='';setTimeout(function(){inp.focus()},50);
}
function alternarMenuFiltro(idMenu,ev){
  if(ev)ev.stopPropagation();
  var menus=document.querySelectorAll('.excel-filter-menu');
  for(var i=0;i<menus.length;i++){if(menus[i].id!==idMenu)menus[i].classList.remove('open')}
  var alvo=document.getElementById(idMenu);if(alvo)alvo.classList.toggle('open');
}
function fecharTodosMenusFiltro(){var menus=document.querySelectorAll('.excel-filter-menu');for(var i=0;i<menus.length;i++)menus[i].classList.remove('open')}
function alternarTodosStatus(marcado){var boxes=document.querySelectorAll('.chk-status-item');for(var i=0;i<boxes.length;i++)boxes[i].checked=marcado;ESTADO.statusSelecionados=marcado?OPCOES_STATUS_FIXAS.slice():[];atualizarRotuloStatus();renderizar()}
function aoAlterarStatusItem(){var boxes=document.querySelectorAll('.chk-status-item');var escolhidos=[];for(var i=0;i<boxes.length;i++)if(boxes[i].checked)escolhidos.push(boxes[i].value);ESTADO.statusSelecionados=escolhidos;document.getElementById('chkStatusTodos').checked=(escolhidos.length===OPCOES_STATUS_FIXAS.length);atualizarRotuloStatus();renderizar()}
function atualizarRotuloStatus(){var lbl=document.getElementById('labelFiltroStatus');var qtd=ESTADO.statusSelecionados.length;if(qtd===OPCOES_STATUS_FIXAS.length)lbl.textContent='Status Título: Geral';else if(qtd===0)lbl.textContent='Status Título: Nenhum';else lbl.textContent='Status Título: '+ESTADO.statusSelecionados.join(', ')}
function alternarTodosHistStatus(marcado){var boxes=document.querySelectorAll('.chk-hist-status-item');for(var i=0;i<boxes.length;i++)boxes[i].checked=marcado;ESTADO.histStatusSelecionados=marcado?OPCOES_HIST_STATUS_FIXAS.slice():[];atualizarRotuloHistStatus();renderizar()}
function aoAlterarHistStatusItem(){var boxes=document.querySelectorAll('.chk-hist-status-item');var escolhidos=[];for(var i=0;i<boxes.length;i++)if(boxes[i].checked)escolhidos.push(boxes[i].value);ESTADO.histStatusSelecionados=escolhidos;document.getElementById('chkHistStatusTodos').checked=(escolhidos.length===OPCOES_HIST_STATUS_FIXAS.length);atualizarRotuloHistStatus();renderizar()}
function atualizarContadoresHistStatus(){
  var mapa={};(ESTADO.acompanhamentoClientes||[]).forEach(function(c){var chaveCli=String(c.codCliente||'').trim().toUpperCase()+'|'+String(c.cliente||'').trim().toUpperCase().replace(/\s+/g,' ');mapa[chaveCli]=c.statusCobranca||'Em cobrança'});
  var qtdEmCob=0,qtdInac=0,qtdNaoPag=0;
  if(ESTADO.abaAtiva==='cobranca_hist'){(ESTADO.acompanhamentoClientes||[]).forEach(function(c){var st=c.statusCobranca||'Em cobrança';if(st==='Em cobrança')qtdEmCob++;else if(st==='Cliente inacessível')qtdInac++;else if(st==='Não pagou proposta')qtdNaoPag++})}
  else{getTitulosBaseFiltroSemStatus().forEach(function(t){if(t.tipoCobranca!=='Cobrança Interna'||t.status==='Pagamento recebido'||Number(t.saldoAReceber||0)<=0)return;var chaveCli=String(t.codCliente||'').trim().toUpperCase()+'|'+String(t.cliente||'').trim().toUpperCase().replace(/\s+/g,' ');var st=mapa[chaveCli]||'Em cobrança';if(st==='Em cobrança')qtdEmCob++;else if(st==='Cliente inacessível')qtdInac++;else if(st==='Não pagou proposta')qtdNaoPag++})}
  var e1=document.getElementById('cntHistEmCobranca'),e2=document.getElementById('cntHistInacessivel'),e3=document.getElementById('cntHistNaoPagou');
  if(e1)e1.textContent=qtdEmCob;if(e2)e2.textContent=qtdInac;if(e3)e3.textContent=qtdNaoPag;
}
function atualizarRotuloHistStatus(){var lbl=document.getElementById('labelFiltroHistStatus');var qtd=ESTADO.histStatusSelecionados.length;if(qtd===OPCOES_HIST_STATUS_FIXAS.length)lbl.textContent='Cobrança: Todos';else if(qtd===0)lbl.textContent='Cobrança: Nenhum';else lbl.textContent='Cobrança: '+ESTADO.histStatusSelecionados.join(', ')}
function preencherFiltroEstab(){
  var mapa={};ESTADO.titulos.forEach(function(t){if(t.codEstab)mapa[String(t.codEstab)]=true});
  var estabs=Object.keys(mapa).sort();
  if(ESTADO.estabsSelecionados===null)ESTADO.estabsSelecionados=estabs.slice();else ESTADO.estabsSelecionados=ESTADO.estabsSelecionados.filter(function(e){return Boolean(mapa[e])});
  var container=document.getElementById('listaOpcoesEstab');
  if(!estabs.length){container.innerHTML='<div style="padding:6px 8px;font-size:11px;color:#64748B;">Sem filiais</div>';atualizarRotuloEstab();return}
  container.innerHTML=estabs.map(function(e){var checked=ESTADO.estabsSelecionados.indexOf(e)!==-1?' checked':'';return '<label class="excel-filter-item"><span class="excel-filter-item-left"><input type="checkbox" class="chk-estab-item" value="'+e+'"'+checked+' onchange="aoAlterarEstabItem()" /><span>Filial '+e+'</span></span></label>'}).join('');
  document.getElementById('chkEstabTodos').checked=(ESTADO.estabsSelecionados.length===estabs.length);atualizarRotuloEstab();
}
function alternarTodosEstabs(marcado){var boxes=document.querySelectorAll('.chk-estab-item');var escolhidos=[];for(var i=0;i<boxes.length;i++){boxes[i].checked=marcado;if(marcado)escolhidos.push(boxes[i].value)}ESTADO.estabsSelecionados=escolhidos;atualizarRotuloEstab();renderizar()}
function aoAlterarEstabItem(){var boxes=document.querySelectorAll('.chk-estab-item');var escolhidos=[];for(var i=0;i<boxes.length;i++)if(boxes[i].checked)escolhidos.push(boxes[i].value);ESTADO.estabsSelecionados=escolhidos;document.getElementById('chkEstabTodos').checked=(boxes.length>0&&escolhidos.length===boxes.length);atualizarRotuloEstab();renderizar()}
function atualizarRotuloEstab(){var lbl=document.getElementById('labelFiltroEstab');var totalBoxes=document.querySelectorAll('.chk-estab-item').length;var qtd=ESTADO.estabsSelecionados.length;if(totalBoxes===0||qtd===totalBoxes)lbl.textContent='Filiais: Todas';else if(qtd===0)lbl.textContent='Filiais: Nenhuma';else lbl.textContent='Filiais: '+ESTADO.estabsSelecionados.map(function(e){return 'F'+e}).join(', ')}
function mostrarToast(msg){var box=document.getElementById('toastBox');if(!box)return;box.textContent=msg;box.style.display='block';clearTimeout(window._toastTimer);window._toastTimer=setTimeout(function(){box.style.display='none'},5000)}
function formatarBRL(valor){return Number(valor||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}
function formatarNumeroTabela(valor){var n=Number(valor||0);if(Math.abs(n)<0.005)return '-';return n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}
function parseMoedaUI(raw){
  if(raw===null||raw===undefined)return 0;
  var s=String(raw).trim().replace(/R\$/gi,'').replace(/\s+/g,'');
  if(!s)return 0;
  if(s.indexOf(',')!==-1&&s.indexOf('.')!==-1)s=s.replace(/\./g,'').replace(',','.');
  else if(s.indexOf(',')!==-1)s=s.replace(',','.');
  var n=parseFloat(s);
  return isNaN(n)?0:Number(n.toFixed(2));
}
function isoAddDias(iso,dias){
  if(!iso)return '';
  var p=iso.split('-');
  if(p.length!==3)return iso;
  var dt=new Date(Date.UTC(Number(p[0]),Number(p[1])-1,Number(p[2])+Number(dias||0)));
  return dt.toISOString().slice(0,10);
}
function abrirModalLimparBase(){var input=document.getElementById('inputConfirmarLimpar');input.value='';validarDigitacaoLimpar();document.getElementById('modalLimparBase').style.display='flex';setTimeout(function(){input.focus()},50)}
function fecharModalLimparBase(){document.getElementById('modalLimparBase').style.display='none'}
function validarDigitacaoLimpar(){var val=(document.getElementById('inputConfirmarLimpar').value||'').trim().toUpperCase();var btn=document.getElementById('btnConfirmarLimpar');if(val==='LIMPAR'){btn.disabled=false;btn.style.opacity='1';btn.style.cursor='pointer'}else{btn.disabled=true;btn.style.opacity='0.45';btn.style.cursor='not-allowed'}}
function executarLimpezaConfirmada(){
  var val=(document.getElementById('inputConfirmarLimpar').value||'').trim().toUpperCase();if(val!=='LIMPAR')return;
  if(!confirm('Confirma definitivamente apagar toda a base de cobrança?'))return;
  fecharModalLimparBase();mostrarToast('Limpando base na nuvem...');
  apiPost('limparBaseCompleta',{}).then(function(){mostrarToast('Base zerada com sucesso.');carregarBase()}).catch(function(err){mostrarToast('Erro ao limpar: '+err.message)});
}
function aplicarDadosCarregados(res){
  ESTADO.hojeISO=res.hojeISO||'';ESTADO.hojeFormatado=res.hojeFormatado||'';ESTADO.titulos=res.titulos||[];ESTADO.acompanhamentoClientes=res.acompanhamentoClientes||[];ESTADO.historico=res.historico||[];
  document.getElementById('subtituloCorte').textContent='Data corte: '+ESTADO.hojeFormatado+' · histórico contém apenas clientes internos em aberto';
  preencherFiltroEstab();preencherFiltroCliente();atualizarRotuloStatus();atualizarRotuloHistStatus();renderizar();
}
function carregarBase(){
  if(!SENHA_SESSAO)return;
  apiPost('obterDadosApp',{}).then(aplicarDadosCarregados).catch(function(err){
    if(err.message&&err.message.indexOf('Senha')!==-1){sairSessao();return}
    document.getElementById('conteudoDinamico').innerHTML='<div class="client-group" style="padding:16px;color:#B91C1C;">Erro ao carregar base: '+err.message+'</div>';
    mostrarToast('Erro ao carregar: '+err.message);
  });
}
function mudarAba(aba){
  ESTADO.abaAtiva=aba;var botoes=document.querySelectorAll('.nav-btn');for(var i=0;i<botoes.length;i++)botoes[i].classList.remove('active');
  var mapaBotoes={painel:'btn-painel',interna:'btn-interna',externa:'btn-externa',devolvidos:'btn-devolvidos',cobranca_hist:'btn-cobranca-hist',historico:'btn-historico'};
  var btnAtivo=document.getElementById(mapaBotoes[aba]);if(btnAtivo)btnAtivo.classList.add('active');
  var titulosMap={painel:'Painel Geral de Protestos',interna:'Cobrança Interna (Bancos)',externa:'Cobrança Externa (Assessorias)',devolvidos:'Devolvidos Assessoria',cobranca_hist:'Histórico de cobrança',historico:'Atualização da base'};
  document.getElementById('tituloPagina').textContent=titulosMap[aba]||'Controle de Cobrança';renderizar();
}
function isTituloEmAberto(t){return t.status!=='Pagamento recebido'}
function getMapaStatusClienteInterno(){var mapa={};(ESTADO.acompanhamentoClientes||[]).forEach(function(c){var ch=String(c.codCliente||'').trim().toUpperCase()+'|'+String(c.cliente||'').trim().toUpperCase().replace(/\s+/g,' ');mapa[ch]=c.statusCobranca||'Em cobrança'});return mapa}
function chaveFiltroCliente_(t){return String(t.codCliente||'').trim().toUpperCase()+'|'+String(t.cliente||'SEM CLIENTE').trim().toUpperCase().replace(/\s+/g,' ')}
function getTitulosBaseFiltroSemStatus(){
  var busca=(document.getElementById('campoBusca').value||'').trim().toLowerCase();var estabsSel=ESTADO.estabsSelecionados||[];var cliSel=ESTADO.clientesSelecionados;
  return ESTADO.titulos.filter(function(t){
    if(ESTADO.abaAtiva==='interna'&&t.tipoCobranca!=='Cobrança Interna')return false;
    if(ESTADO.abaAtiva==='externa'&&t.tipoCobranca!=='Cobrança Externa')return false;
    if(ESTADO.abaAtiva==='devolvidos'&&t.tipoCobranca!=='Devolvidos Assessoria')return false;
    if(estabsSel.indexOf(String(t.codEstab))===-1)return false;
    if(Array.isArray(cliSel)&&cliSel.indexOf(chaveFiltroCliente_(t))===-1)return false;
    if(busca){var alvo=(t.cliente+' '+t.codCliente+' '+t.fatura+' '+t.nf+' '+t.agenteCobrador).toLowerCase();if(alvo.indexOf(busca)===-1)return false}
    return true;
  });
}
function getTitulosFiltrados(){
  var statusSel=ESTADO.statusSelecionados||[];var histSel=ESTADO.histStatusSelecionados||[];var mapaHist=getMapaStatusClienteInterno();var base=getTitulosBaseFiltroSemStatus();
  return base.filter(function(t){
    if(statusSel.indexOf(String(t.status))===-1)return false;
    if(histSel.length<OPCOES_HIST_STATUS_FIXAS.length){if(t.tipoCobranca!=='Cobrança Interna'||t.status==='Pagamento recebido'||Number(t.saldoAReceber||0)<=0)return false;var ch=String(t.codCliente||'').trim().toUpperCase()+'|'+String(t.cliente||'').trim().toUpperCase().replace(/\s+/g,' ');var stCli=mapaHist[ch]||'Em cobrança';if(histSel.indexOf(stCli)===-1)return false}
    return true;
  });
}
function getClientesAcompanhamentoFiltrados(){
  var busca=(document.getElementById('campoBusca').value||'').trim().toLowerCase();var estabsSel=ESTADO.estabsSelecionados||[];var histSel=ESTADO.histStatusSelecionados||[];var cliSel=ESTADO.clientesSelecionados;
  return (ESTADO.acompanhamentoClientes||[]).filter(function(c){
    if(Number(c.valorTotal||0)<=0)return false;if(estabsSel.indexOf(String(c.codEstab))===-1)return false;
    var chCli=String(c.codCliente||'').trim().toUpperCase()+'|'+String(c.cliente||'SEM CLIENTE').trim().toUpperCase().replace(/\s+/g,' ');
    if(Array.isArray(cliSel)&&cliSel.indexOf(chCli)===-1)return false;
    var st=c.statusCobranca||'Em cobrança';if(histSel.indexOf(st)===-1)return false;
    if(busca){var alvo=(c.cliente+' '+c.codCliente+' '+c.codEstab+' '+(c.historicoCobranca||'')+' '+st).toLowerCase();if(alvo.indexOf(busca)===-1)return false}
    return true;
  }).sort(function(a,b){return normalizarNomeClienteGrupo_(a.cliente).localeCompare(normalizarNomeClienteGrupo_(b.cliente),'pt-BR')});
}
function renderizarKPIs(){
  var area=document.getElementById('kpisArea');
  if(ESTADO.abaAtiva==='cobranca_hist'){
    var cliVisiveis=getClientesAcompanhamentoFiltrados();var totGeral=cliVisiveis.reduce(function(s,c){return s+Number(c.valorTotal||0)},0);
    var qtdInac=cliVisiveis.filter(function(c){return c.statusCobranca==='Cliente inacessível'}).length;var qtdNaoPag=cliVisiveis.filter(function(c){return c.statusCobranca==='Não pagou proposta'}).length;var qtdVencidas=cliVisiveis.filter(function(c){return Boolean(c.propostaVencida)}).length;
    area.innerHTML='<div class="kpi-box"><div class="kpi-label">Valor Total Interno em Aberto</div><div class="kpi-val">'+formatarBRL(totGeral)+'</div><div class="kpi-sub">'+cliVisiveis.length+' cliente(s) interno(s) para cobrar</div></div><div class="kpi-box"><div class="kpi-label">Clientes Inacessíveis</div><div class="kpi-val">'+qtdInac+'</div><div class="kpi-sub">Status: Cliente inacessível</div></div><div class="kpi-box"><div class="kpi-label">Não Pagou Proposta</div><div class="kpi-val">'+qtdNaoPag+'</div><div class="kpi-sub">Status: Não pagou proposta</div></div><div class="kpi-box"><div class="kpi-label">Propostas Vencidas</div><div class="kpi-val" style="color:'+(qtdVencidas>0?'#B91C1C':'#15803D')+'">'+qtdVencidas+'</div><div class="kpi-sub">Vencimento até '+(ESTADO.hojeFormatado||'hoje')+'</div></div>';
    return;
  }
  var visiveis=getTitulosFiltrados();var baseSemStatus=getTitulosBaseFiltroSemStatus().filter(isTituloEmAberto);
  var valTitulo=visiveis.reduce(function(acc,t){return acc+Number(t.valorTitulo||0)},0);var valRecebido=visiveis.reduce(function(acc,t){return acc+Number(t.valorRecebido||0)},0);
  var saldoReceber=visiveis.reduce(function(acc,t){return acc+((t.status==='Pagamento recebido')?0:Number(t.saldoAReceber||0))},0);
  var qtdAbertos=baseSemStatus.length;var qtdEmCobranca=baseSemStatus.filter(function(t){return t.status==='Em cobrança'}).length;var qtdIniciar=baseSemStatus.filter(function(t){return t.status==='Iniciar cobrança'}).length;
  area.innerHTML='<div class="kpi-box"><div class="kpi-label">Valor do Título</div><div class="kpi-val">'+formatarBRL(valTitulo)+'</div><div class="kpi-sub">Filtro atual: '+visiveis.length+' título(s)</div></div><div class="kpi-box"><div class="kpi-label">Valor Recebido</div><div class="kpi-val">'+formatarBRL(valRecebido)+'</div><div class="kpi-sub">Abatimentos / recebidos</div></div><div class="kpi-box"><div class="kpi-label">Saldo a Receber</div><div class="kpi-val">'+formatarBRL(saldoReceber)+'</div><div class="kpi-sub">Valor real em aberto</div></div><div class="kpi-box"><div class="kpi-label">Títulos em Aberto</div><div class="kpi-val">'+qtdAbertos+'</div><div class="kpi-sub">Em cobrança: <strong>'+qtdEmCobranca+'</strong> · A iniciar: <strong>'+qtdIniciar+'</strong></div></div>';
}
function normalizarNomeClienteGrupo_(nome){return String(nome||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9\s]/g,' ').replace(/\s+/g,' ').trim()}
function renderizarAcompanhamentoClientes(){
  var lista=getClientesAcompanhamentoFiltrados();
  if(!lista.length)return '<div class="client-group" style="padding:16px;color:#64748B;">Nenhum cliente interno em aberto encontrado para os filtros selecionados.</div>';
  var linhasHTML=lista.map(function(c){
    var chaveEscapada=encodeURIComponent(c.chave);var vencida=Boolean(c.vencimentoProposta&&ESTADO.hojeISO&&c.vencimentoProposta<=ESTADO.hojeISO);
    var classeProposta=vencida?' class="celula-proposta-vencida"':'';var alertaVencida=vencida?'<span class="badge-vencida">VENCIDA</span>':'';
    return '<tr><td><strong>'+(c.codEstab||'-')+'</strong></td><td><strong>'+c.cliente+'</strong></td><td style="text-align:right;"><strong>'+formatarNumeroTabela(c.valorTotal)+'</strong></td><td style="text-align:right;">'+formatarNumeroTabela(c.emCobranca)+'</td><td style="text-align:right;">'+formatarNumeroTabela(c.iniciarCobranca)+'</td><td><input type="date" class="mini-input" value="'+(c.inicioCobranca||'')+'" onchange="salvarAcompanhamento(\''+chaveEscapada+'\',\'inicioCobranca\',this.value)" /></td><td><input type="date" class="mini-input" value="'+(c.ultimaAtualizacao||'')+'" onchange="salvarAcompanhamento(\''+chaveEscapada+'\',\'ultimaAtualizacao\',this.value)" /></td><td><textarea class="hist-textarea" placeholder="Escreva o histórico manual de cobrança..." onchange="salvarAcompanhamento(\''+chaveEscapada+'\',\'historicoCobranca\',this.value)">'+(c.historicoCobranca||'')+'</textarea></td><td><select class="mini-select" onchange="salvarAcompanhamento(\''+chaveEscapada+'\',\'statusCobranca\',this.value)"><option value="Em cobrança"'+(c.statusCobranca==='Em cobrança'?' selected':'')+'>Em cobrança</option><option value="Cliente inacessível"'+(c.statusCobranca==='Cliente inacessível'?' selected':'')+'>Cliente inacessível</option><option value="Não pagou proposta"'+(c.statusCobranca==='Não pagou proposta'?' selected':'')+'>Não pagou proposta</option></select></td><td'+classeProposta+'><div style="display:flex;align-items:center;gap:4px;"><input type="date" class="mini-input" value="'+(c.vencimentoProposta||'')+'" onchange="salvarAcompanhamento(\''+chaveEscapada+'\',\'vencimentoProposta\',this.value)" />'+alertaVencida+'</div></td><td><button type="button" class="btn-proposta" onclick="abrirPropostaCliente(\''+chaveEscapada+'\')">Proposta</button></td></tr>';
  }).join('');
  return '<div class="client-group"><div class="table-wrap"><table class="tabela-acompanhamento"><thead><tr><th>EST</th><th>CLIENTE</th><th style="text-align:right;">Valor Total</th><th style="text-align:right;">Em cobrança</th><th style="text-align:right;">Iniciar Cobrança</th><th>INICIO COBRANÇA</th><th>ÚLTIMA ATUALIZAÇÃO</th><th style="min-width:270px;">HISTÓRICO DE COBRANÇA</th><th>STATUS</th><th>VENCIMENTO PROPOSTA</th><th>AÇÃO</th></tr></thead><tbody>'+linhasHTML+'</tbody></table></div></div>';
}
function salvarAcompanhamento(chaveEncoded,campo,valor){
  var chave=decodeURIComponent(chaveEncoded);var payload={};payload[campo]=valor;mostrarToast('Salvando acompanhamento do cliente...');
  apiPost('atualizarAcompanhamentoCliente',{chaveCliente:chave,atualizacoes:payload}).then(function(res){if(res&&res.sucesso){mostrarToast('Histórico de cobrança salvo!');carregarBase()}}).catch(function(err){mostrarToast('Erro ao salvar: '+err.message)});
}
function preencherFiltroCliente(){
  var mapa={};
  ESTADO.titulos.forEach(function(t){
    var ch=chaveFiltroCliente_(t);
    var nome=String(t.cliente||'SEM CLIENTE').trim()||'SEM CLIENTE';
    var cod=String(t.codCliente||'').trim();
    if(!mapa[ch])mapa[ch]={chave:ch,label:nome+(cod?' ('+cod+')':'')};
  });
  var lista=Object.keys(mapa).map(function(k){return mapa[k]}).sort(function(a,b){return a.label.localeCompare(b.label,'pt-BR')});
  var todasChaves=lista.map(function(x){return x.chave});
  if(ESTADO.clientesSelecionados===null)ESTADO.clientesSelecionados=todasChaves.slice();
  else ESTADO.clientesSelecionados=ESTADO.clientesSelecionados.filter(function(c){return Boolean(mapa[c])});
  var container=document.getElementById('listaOpcoesCliente');
  if(!lista.length){container.innerHTML='<div style="padding:6px 8px;font-size:11px;color:#64748B;">Sem clientes</div>';atualizarRotuloCliente();return}
  container.innerHTML=lista.map(function(item){
    var checked=ESTADO.clientesSelecionados.indexOf(item.chave)!==-1?' checked':'';
    var esc=encodeURIComponent(item.chave);
    return '<label class="excel-filter-item cliente-filtro-row" data-busca="'+item.label.toLowerCase().replace(/"/g,'&quot;')+'"><span class="excel-filter-item-left"><input type="checkbox" class="chk-cliente-item" value="'+esc+'"'+checked+' onchange="aoAlterarClienteItem()" /><span>'+item.label+'</span></span></label>';
  }).join('');
  document.getElementById('chkClienteTodos').checked=(ESTADO.clientesSelecionados.length===lista.length);
  atualizarRotuloCliente();
}
function filtrarListaOpcoesCliente(){
  var q=(document.getElementById('buscaFiltroCliente').value||'').trim().toLowerCase();
  var rows=document.querySelectorAll('.cliente-filtro-row');
  for(var i=0;i<rows.length;i++){
    var txt=rows[i].getAttribute('data-busca')||'';
    rows[i].style.display=(!q||txt.indexOf(q)!==-1)?'flex':'none';
  }
}
function alternarTodosClientes(marcado){
  var rows=document.querySelectorAll('.cliente-filtro-row');
  var temBuscaVisivel=false;
  for(var i=0;i<rows.length;i++)if(rows[i].style.display==='none'){temBuscaVisivel=true;break}
  var boxes=document.querySelectorAll('.chk-cliente-item');
  for(var j=0;j<boxes.length;j++){
    var rowVisivel=!temBuscaVisivel||(boxes[j].closest('.cliente-filtro-row')&&boxes[j].closest('.cliente-filtro-row').style.display!=='none');
    if(rowVisivel)boxes[j].checked=marcado;
  }
  var escolhidos=[];
  for(var k=0;k<boxes.length;k++)if(boxes[k].checked)escolhidos.push(decodeURIComponent(boxes[k].value));
  ESTADO.clientesSelecionados=escolhidos;
  atualizarRotuloCliente();
  renderizar();
}
function aoAlterarClienteItem(){
  var boxes=document.querySelectorAll('.chk-cliente-item');
  var escolhidos=[];
  for(var i=0;i<boxes.length;i++)if(boxes[i].checked)escolhidos.push(decodeURIComponent(boxes[i].value));
  ESTADO.clientesSelecionados=escolhidos;
  document.getElementById('chkClienteTodos').checked=(boxes.length>0&&escolhidos.length===boxes.length);
  atualizarRotuloCliente();
  renderizar();
}
function atualizarRotuloCliente(){
  var lbl=document.getElementById('labelFiltroCliente');
  var totalBoxes=document.querySelectorAll('.chk-cliente-item').length;
  var qtd=(ESTADO.clientesSelecionados||[]).length;
  if(!lbl)return;
  if(totalBoxes===0||qtd===totalBoxes)lbl.textContent='Clientes: Todos';
  else if(qtd===0)lbl.textContent='Clientes: Nenhum';
  else if(qtd===1)lbl.textContent='Cliente: 1 selecionado';
  else lbl.textContent='Clientes: '+qtd+' selecionados';
}
var _sincronizandoScroll=false;
function sincronizarScrollTabelas(){
  var wraps=document.querySelectorAll('#conteudoDinamico .table-wrap');
  if(!wraps.length)return;
  var scrollAtual=0;
  for(var i=0;i<wraps.length;i++)if(wraps[i].scrollLeft>0){scrollAtual=wraps[i].scrollLeft;break}
  wraps.forEach(function(w){
    if(scrollAtual>0&&w.scrollLeft!==scrollAtual)w.scrollLeft=scrollAtual;
    w.onscroll=function(){
      if(_sincronizandoScroll)return;
      _sincronizandoScroll=true;
      var pos=w.scrollLeft;
      wraps.forEach(function(other){if(other!==w)other.scrollLeft=pos});
      setTimeout(function(){_sincronizandoScroll=false},0);
    };
  });
}
function renderizarAgrupadoPorCliente(lista){
  if(!lista.length)return '<div class="client-group" style="padding:16px;color:#64748B;">Nenhum título encontrado para os filtros selecionados.</div>';
  var grupos={};lista.forEach(function(t){var chave=(t.codCliente||'')+'|'+(t.cliente||'SEM CLIENTE');if(!grupos[chave])grupos[chave]={codCliente:t.codCliente,cliente:t.cliente,chaveOrdenacao:normalizarNomeClienteGrupo_(t.cliente)+'|'+String(t.codCliente||''),titulos:[]};grupos[chave].titulos.push(t)});
  var chavesOrdenadas=Object.keys(grupos).sort(function(a,b){return grupos[a].chaveOrdenacao.localeCompare(grupos[b].chaveOrdenacao,'pt-BR')});
  return chavesOrdenadas.map(function(k){
    var g=grupos[k];var somaSaldo=g.titulos.reduce(function(s,x){return s+((x.status==='Pagamento recebido')?0:Number(x.saldoAReceber||0))},0);
    var temInternoAberto=g.titulos.some(function(x){return x.tipoCobranca==='Cobrança Interna'&&x.status!=='Pagamento recebido'&&Number(x.saldoAReceber||0)>0});
    var chaveCliEnc=encodeURIComponent(chaveFiltroCliente_(g.titulos[0]));
    var btnPropHTML=temInternoAberto?'<button type="button" class="btn-proposta" style="margin-top:4px;" onclick="abrirPropostaCliente(\''+chaveCliEnc+'\')">Gerar Proposta</button>':'';
    var linhasHTML=g.titulos.map(function(t){
      var saldoExibido=(t.status==='Pagamento recebido')?0:Number(t.saldoAReceber||0);
      var ehNovo=Boolean(t.novoNaBase&&t.status==='Iniciar cobrança');
      var trCls=ehNovo?' class="linha-novo-titulo"':'';
      var badgeNovo=ehNovo?'<span class="badge-novo">NOVO</span>':'';
      return '<tr'+trCls+'><td>'+t.codEstab+'</td><td><strong>'+t.fatura+'</strong>'+badgeNovo+'</td><td>'+(t.nf||'-')+'</td><td>'+t.agenteCobrador+'</td><td>'+(t.emissaoFormatada||'-')+'</td><td>'+(t.vencimentoFormatada||'-')+'</td><td>'+formatarBRL(t.valorTitulo)+'</td><td>'+formatarBRL(t.valorRecebido)+'</td><td><strong>'+formatarBRL(saldoExibido)+'</strong></td><td><span class="badge-protesto">● Protestado</span></td><td>'+t.diasEmAberto+' dias</td><td>'+t.aging+'</td><td><select class="mini-select" onchange="salvarCampo(\''+t.id+'\',\'status\',this.value)"><option value="Iniciar cobrança"'+(t.status==='Iniciar cobrança'?' selected':'')+'>Iniciar cobrança</option><option value="Em cobrança"'+(t.status==='Em cobrança'?' selected':'')+'>Em cobrança</option><option value="Pagamento recebido"'+(t.status==='Pagamento recebido'?' selected':'')+'>Pagamento recebido</option></select></td><td><input type="date" class="mini-input" value="'+(t.dataPagamento||'')+'" onchange="salvarCampo(\''+t.id+'\',\'dataPagamento\',this.value)" /></td><td>'+(t.mesPagamento||'-')+'</td><td>'+(t.anoPagamento||'-')+'</td><td><select class="mini-select" onchange="salvarCampo(\''+t.id+'\',\'nroCanhoto\',this.value)"><option value="Solicitar"'+(t.nroCanhoto==='Solicitar'?' selected':'')+'>Solicitar</option><option value="Solicitado"'+(t.nroCanhoto==='Solicitado'?' selected':'')+'>Solicitado</option></select></td><td><input type="date" class="mini-input" value="'+(t.followUpInclusaoBase||'')+'" onchange="salvarCampo(\''+t.id+'\',\'followUpInclusaoBase\',this.value)" /></td><td>'+(t.mesInclusao||'-')+'</td><td>'+(t.anoInclusao||'-')+'</td><td><input type="date" class="mini-input" value="'+(t.dataEfetivaProtesto||'')+'" onchange="salvarCampo(\''+t.id+'\',\'dataEfetivaProtesto\',this.value)" /></td></tr>';
    }).join('');
    return '<div class="client-group"><div class="client-header"><div><div class="client-name">'+g.cliente+'</div><div class="client-meta">Código: '+(g.codCliente||'-')+' · '+g.titulos.length+' título(s)</div></div><div style="text-align:right;"><div class="client-meta">Saldo a receber do cliente</div><div class="client-name">'+formatarBRL(somaSaldo)+'</div>'+btnPropHTML+'</div></div><div class="table-wrap"><table class="tabela-titulos"><thead><tr><th>Cod Estab</th><th>Fatura</th><th>NF-e</th><th>Agente Cobrador</th><th>Emissão</th><th>Vencimento</th><th>Valor do Título</th><th>Valor Recebido</th><th>Saldo a Receber</th><th>Protestado</th><th>Dias em aberto</th><th>Aging</th><th>STATUS</th><th>Data do Pagamento</th><th>Mês Pag.</th><th>Ano Pag.</th><th>Nro Canhoto</th><th>FollowUp Inclusão</th><th>Mês Inc.</th><th>Ano Inc.</th><th>Data Efetiva Protesto</th></tr></thead><tbody>'+linhasHTML+'</tbody></table></div></div>';
  }).join('');
}

/* ==================== PROPOSTA & E-MAIL ==================== */
function resetarParametrosProposta(){
  document.getElementById('propDataRef').value=ESTADO.hojeISO||isoAddDias(new Date().toISOString().slice(0,10),0);
  document.getElementById('propTaxaAM').value='2.00';
  document.getElementById('propTaxaAD').value='0.07';
  document.getElementById('propTarifaPadrao').value='5.50';
  document.getElementById('propIsentarJuros').value='NAO';
  document.getElementById('propIsentarTarifas').value='NAO';
  document.getElementById('propIsentarCartorio').value='NAO';
  document.getElementById('propNumParcelas').value='1';
  document.getElementById('propPeriodicidadeSel').value='30';
  document.getElementById('propDiasCustomWrap').style.display='none';
  document.getElementById('propDiasCustom').value='7';
  document.getElementById('propVenc1Parc').value=isoAddDias(document.getElementById('propDataRef').value,30);
  document.getElementById('propEntradaValor').value='';
  PROP_STATE.vencimentosEditados={};
  var tp=parseMoedaUI(document.getElementById('propTarifaPadrao').value);
  PROP_STATE.itens.forEach(function(it){
    it.selecionado=true;
    it.tarifa=tp;
    it.hold=0;
    it.cartorio=0;
  });
  renderizarTabelaTitulosProposta();
  recalcularProposta();
}
function abrirPropostaCliente(chaveEncoded){
  var chave=decodeURIComponent(chaveEncoded);
  // Filtra ESTRITAMENTE títulos em Cobrança Interna (banco) em aberto deste cliente
  var internos=ESTADO.titulos.filter(function(t){
    return chaveFiltroCliente_(t)===chave && t.tipoCobranca==='Cobrança Interna' && t.status!=='Pagamento recebido' && Number(t.saldoAReceber||0)>0;
  });
  if(!internos.length){
    mostrarToast('Este cliente não possui títulos internos (em banco) em aberto para proposta.');
    return;
  }
  PROP_STATE.chaveCliente=chave;
  PROP_STATE.nomeCliente=internos[0].cliente||'Cliente';
  PROP_STATE.codCliente=internos[0].codCliente||'';
  PROP_STATE.itens=internos.map(function(t){
    return {
      id:t.id,
      codEstab:t.codEstab||'',
      fatura:t.fatura||'',
      nf:t.nf||'',
      agenteCobrador:t.agenteCobrador||'',
      vencimento:t.vencimento||'',
      vencimentoFormatada:t.vencimentoFormatada||formatarDataBR_(t.vencimento),
      saldo:Number(t.saldoAReceber||0),
      selecionado:true,
      tarifa:5.50,
      hold:0,
      cartorio:0
    };
  });
  document.getElementById('propTituloCliente').textContent='Proposta — '+PROP_STATE.nomeCliente+(PROP_STATE.codCliente?' ('+PROP_STATE.codCliente+')':'');
  document.getElementById('propEmailPara').value='';
  document.getElementById('propEmailAssunto').value='Proposta de Regularização de Débito - '+PROP_STATE.nomeCliente;
  resetarParametrosProposta();
  document.getElementById('modalProposta').style.display='flex';
}
function fecharModalProposta(){
  document.getElementById('modalProposta').style.display='none';
}
function aoMudarTaxaAM(){
  var am=parseFloat(document.getElementById('propTaxaAM').value);
  if(!isNaN(am)){
    var ad=(am/30).toFixed(2);
    document.getElementById('propTaxaAD').value=ad;
  }
  recalcularProposta();
}
function aoMudarPeriodicidade(){
  var sel=document.getElementById('propPeriodicidadeSel').value;
  document.getElementById('propDiasCustomWrap').style.display=(sel==='CUSTOM')?'block':'none';
  PROP_STATE.vencimentosEditados={};
  recalcularProposta();
}
function marcarTodosTitulosProposta(marcado){
  PROP_STATE.itens.forEach(function(it){it.selecionado=Boolean(marcado)});
  renderizarTabelaTitulosProposta();
  recalcularProposta();
}
function aplicarTarifaPadraoNosTitulos(){
  var val=parseMoedaUI(document.getElementById('propTarifaPadrao').value);
  PROP_STATE.itens.forEach(function(it){it.tarifa=val});
  renderizarTabelaTitulosProposta();
  recalcularProposta();
}
function calcularDiasAtrasoData_(vencISO,refISO){
  if(!vencISO||!refISO)return 0;
  var dRef=new Date(refISO+'T00:00:00Z');
  var dVenc=new Date(vencISO+'T00:00:00Z');
  var diff=Math.floor((dRef.getTime()-dVenc.getTime())/(1000*60*60*24));
  return diff>0?diff:0;
}
function renderizarTabelaTitulosProposta(){
  var refISO=document.getElementById('propDataRef').value||ESTADO.hojeISO;
  var taxaAD=parseFloat(document.getElementById('propTaxaAD').value)||0;
  var isentJuros=(document.getElementById('propIsentarJuros').value==='SIM');
  var isentTarifas=(document.getElementById('propIsentarTarifas').value==='SIM');
  var isentCart=(document.getElementById('propIsentarCartorio').value==='SIM');

  var html=PROP_STATE.itens.map(function(it,idx){
    var atraso=calcularDiasAtrasoData_(it.vencimento,refISO);
    var juros=isentJuros?0:Number((it.saldo*(taxaAD/100)*atraso).toFixed(2));
    var tar=isentTarifas?0:Number(it.tarifa||0);
    var cart=isentCart?0:Number(it.cartorio||0);
    var hold=Number(it.hold||0);
    var tot=it.selecionado?Number((it.saldo+juros+tar+cart+hold).toFixed(2)):0;
    return '<tr>'+
      '<td style="text-align:center;"><input type="checkbox" '+(it.selecionado?'checked':'')+' onchange="PROP_STATE.itens['+idx+'].selecionado=this.checked;recalcularProposta()" /></td>'+
      '<td>'+it.codEstab+'</td>'+
      '<td><strong>'+it.fatura+'</strong></td>'+
      '<td>'+(it.nf||'-')+'</td>'+
      '<td>'+it.agenteCobrador+'</td>'+
      '<td>'+it.vencimentoFormatada+'</td>'+
      '<td style="text-align:right;">'+formatarBRL(it.saldo)+'</td>'+
      '<td style="text-align:right;">'+atraso+'</td>'+
      '<td style="text-align:right;">'+formatarBRL(juros)+'</td>'+
      '<td style="text-align:right;"><input type="number" step="0.01" class="mini-input" style="width:72px;text-align:right;" value="'+Number(it.tarifa||0).toFixed(2)+'" onchange="PROP_STATE.itens['+idx+'].tarifa=parseMoedaUI(this.value);recalcularProposta()" /></td>'+
      '<td style="text-align:right;"><input type="number" step="0.01" class="mini-input" style="width:72px;text-align:right;" value="'+Number(it.hold||0).toFixed(2)+'" onchange="PROP_STATE.itens['+idx+'].hold=parseMoedaUI(this.value);recalcularProposta()" /></td>'+
      '<td style="text-align:right;"><input type="number" step="0.01" class="mini-input" style="width:72px;text-align:right;" value="'+Number(it.cartorio||0).toFixed(2)+'" onchange="PROP_STATE.itens['+idx+'].cartorio=parseMoedaUI(this.value);recalcularProposta()" /></td>'+
      '<td style="text-align:right;"><strong>'+formatarBRL(tot)+'</strong></td>'+
    '</tr>';
  }).join('');
  document.getElementById('propListaTitulosBody').innerHTML=html;
}
function recalcularProposta(){
  renderizarTabelaTitulosProposta();
  var refISO=document.getElementById('propDataRef').value||ESTADO.hojeISO;
  var taxaAD=parseFloat(document.getElementById('propTaxaAD').value)||0;
  var isentJuros=(document.getElementById('propIsentarJuros').value==='SIM');
  var isentTarifas=(document.getElementById('propIsentarTarifas').value==='SIM');
  var isentCart=(document.getElementById('propIsentarCartorio').value==='SIM');

  var somaSaldo=0,somaJuros=0,somaTarifas=0,somaHold=0,somaCart=0;
  var faturasSel=[];
  PROP_STATE.itens.forEach(function(it){
    if(!it.selecionado)return;
    var atraso=calcularDiasAtrasoData_(it.vencimento,refISO);
    var juros=isentJuros?0:Number((it.saldo*(taxaAD/100)*atraso).toFixed(2));
    var tar=isentTarifas?0:Number(it.tarifa||0);
    var hold=Number(it.hold||0);
    var cart=isentCart?0:Number(it.cartorio||0);
    somaSaldo=Number((somaSaldo+it.saldo).toFixed(2));
    somaJuros=Number((somaJuros+juros).toFixed(2));
    somaTarifas=Number((somaTarifas+tar).toFixed(2));
    somaHold=Number((somaHold+hold).toFixed(2));
    somaCart=Number((somaCart+cart).toFixed(2));
    faturasSel.push(it.fatura+(it.nf?' (NF '+it.nf+')':''));
  });

  var encargos=Number((somaJuros+somaTarifas+somaHold+somaCart).toFixed(2));
  var totalGeral=Number((somaSaldo+encargos).toFixed(2));

  var entradaInformada=parseMoedaUI(document.getElementById('propEntradaValor').value);
  var avisoEl=document.getElementById('propAvisoEntrada');
  if(entradaInformada>somaSaldo){
    avisoEl.style.display='block';
    avisoEl.textContent='Atenção: o valor de entrada informado ('+formatarBRL(entradaInformada)+') ultrapassa o saldo principal selecionado ('+formatarBRL(somaSaldo)+'). Limitado ao saldo principal.';
    entradaInformada=somaSaldo;
  }else if(entradaInformada>0&&entradaInformada<encargos){
    avisoEl.style.display='block';
    avisoEl.textContent='Atenção: os juros e encargos ('+formatarBRL(encargos)+') são alocados na entrada; verifique o valor da entrada com o cliente.';
  }else{
    avisoEl.style.display='none';
  }

  // Juros e encargos sempre vão na entrada
  var entradaComEncargos=Number((entradaInformada+encargos).toFixed(2));
  var saldoRestante=Number(Math.max(0,somaSaldo-entradaInformada).toFixed(2));

  var qtdParc=Math.max(1,parseInt(document.getElementById('propNumParcelas').value,10)||1);
  var perSel=document.getElementById('propPeriodicidadeSel').value;
  var perDias=(perSel==='CUSTOM')?Math.max(1,parseInt(document.getElementById('propDiasCustom').value,10)||7):parseInt(perSel,10);
  var venc1=document.getElementById('propVenc1Parc').value||isoAddDias(refISO,perDias);

  var linhasPrevia=[];
  if(entradaComEncargos>0||(saldoRestante===0&&totalGeral>0)){
    var dtEnt=PROP_STATE.vencimentosEditados['entrada']||refISO;
    var valEnt=(saldoRestante===0)?totalGeral:entradaComEncargos;
    linhasPrevia.push({
      key:'entrada',
      condicao:(saldoRestante===0)?'À Vista (+ Juros/Encargos)':'Entrada (+ Juros/Encargos)',
      venc:dtEnt,
      valor:valEnt,
      editavel:true
    });
  }

  if(saldoRestante>0){
    var baseParc=Number((saldoRestante/qtdParc).toFixed(2));
    var acum=0;
    for(var i=0;i<qtdParc;i++){
      var valP;
      if(i<qtdParc-1){
        valP=baseParc;
        acum=Number((acum+valP).toFixed(2));
      }else{
        valP=Number((saldoRestante-acum).toFixed(2));
      }
      var dtCalc=isoAddDias(venc1,i*perDias);
      var keyP='parc_'+i;
      var dtP=PROP_STATE.vencimentosEditados[keyP]||dtCalc;
      linhasPrevia.push({
        key:keyP,
        condicao:'Parcela '+(i+1)+'/'+qtdParc+' ('+perDias+'d)',
        venc:dtP,
        valor:valP,
        editavel:true
      });
    }
  }

  document.getElementById('sumSaldoSel').textContent=formatarBRL(somaSaldo);
  document.getElementById('sumEncargos').textContent=formatarBRL(encargos);
  document.getElementById('sumTotalGeral').textContent=formatarBRL(totalGeral);
  document.getElementById('sumEntradaComJuros').textContent=formatarBRL(entradaComEncargos);

  var prevHTML=linhasPrevia.length?linhasPrevia.map(function(lp){
    return '<tr>'+
      '<td><strong>'+lp.condicao+'</strong></td>'+
      '<td><input type="date" class="mini-input" value="'+lp.venc+'" onchange="PROP_STATE.vencimentosEditados[\''+lp.key+'\']=this.value;atualizarTextoEmailProposta()" /></td>'+
      '<td style="text-align:right;"><strong>'+formatarBRL(lp.valor)+'</strong></td>'+
    '</tr>';
  }).join(''):'<tr><td colspan="3" style="color:#64748B;">Selecione ao menos um título ou informe uma entrada.</td></tr>';
  document.getElementById('propPreviaBody').innerHTML=prevHTML;

  PROP_STATE._resumoAtual={
    refISO:refISO,
    faturasTexto:faturasSel.join(', ')||'-',
    somaSaldo:somaSaldo,
    somaJuros:somaJuros,
    somaTarifas:somaTarifas,
    somaHold:somaHold,
    somaCart:somaCart,
    encargos:encargos,
    totalGeral:totalGeral,
    entradaInformada:entradaInformada,
    entradaComEncargos:entradaComEncargos,
    saldoRestante:saldoRestante,
    linhasPrevia:linhasPrevia
  };
  atualizarTextoEmailProposta();
}
function atualizarTextoEmailProposta(){
  var r=PROP_STATE._resumoAtual;
  if(!r)return;
  var linhasCronograma=r.linhasPrevia.map(function(lp){
    return '- '+lp.condicao+' | Vencimento: '+formatarDataBR_(lp.venc)+' | Valor: '+formatarBRL(lp.valor);
  }).join('\n');

  var txt='Prezados(as),\n\n'+
    'Segue proposta de regularização referente aos títulos em cobrança interna da empresa '+PROP_STATE.nomeCliente+(PROP_STATE.codCliente?' (Cód. '+PROP_STATE.codCliente+')':'')+':\n\n'+
    'Títulos selecionados: '+r.faturasTexto+'\n'+
    'Data de referência: '+formatarDataBR_(r.refISO)+'\n'+
    'Saldo principal selecionado: '+formatarBRL(r.somaSaldo)+'\n'+
    'Juros e tarifas/encargos (alocados na entrada): '+formatarBRL(r.encargos)+'\n'+
    'Valor total da proposta: '+formatarBRL(r.totalGeral)+'\n\n'+
    'Condições de pagamento:\n'+
    (linhasCronograma||'- A definir')+'\n\n'+
    'Por favor, nos confirme o aceite para darmos sequência à liberação/baixa.\n\n'+
    'Atenciosamente,\n'+
    'Contas a Receber / Cobrança';

  document.getElementById('propEmailCorpo').value=txt;
}
function copiarEmailProposta(){
  var el=document.getElementById('propEmailCorpo');
  if(!el)return;
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(el.value).then(function(){mostrarToast('Texto do e-mail copiado!')}).catch(function(){
      el.select();document.execCommand('copy');mostrarToast('Texto do e-mail copiado!');
    });
  }else{
    el.select();document.execCommand('copy');mostrarToast('Texto do e-mail copiado!');
  }
}
function abrirMailtoProposta(){
  var para=encodeURIComponent((document.getElementById('propEmailPara').value||'').trim());
  var assunto=encodeURIComponent((document.getElementById('propEmailAssunto').value||'Proposta de Pagamento').trim());
  var corpo=encodeURIComponent(document.getElementById('propEmailCorpo').value||'');
  window.location.href='mailto:'+para+'?subject='+assunto+'&body='+corpo;
}

/* ==================== LOGS, PAINEL, IMPORT/EXPORT ==================== */
function baixarDetalhesLog(logId){
  var item=ESTADO.historico.find(function(h){return String(h.id)===String(logId)});if(!item||!item.titulosDetalhe||!item.titulosDetalhe.length){mostrarToast('Não há títulos detalhados anexados neste registro.');return}
  var cabecalho=['Cod Estab','Cod Cliente','Cliente','Fatura','NF-e','Agente Cobrador','Emissão','Vencimento','Valor do Título','Valor Recebido','Saldo a Receber','STATUS','Data do Pagamento','Observação'];
  var linhas=[cabecalho].concat(item.titulosDetalhe.map(function(d){return [d.codEstab,d.codCliente,d.cliente,d.fatura,d.nf,d.agenteCobrador,d.emissao,d.vencimento,d.valorTitulo,d.valorRecebido,d.saldoAReceber,d.status,d.dataPagamento,d.observacao]}));
  var linhasHTML=linhas.map(function(linha,idx){var tag=idx===0?'th':'td';return '<tr>'+linha.map(function(c){var v=(c===undefined||c===null)?'':String(c);return '<'+tag+'>'+v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')+'</'+tag+'>'}).join('')+'</tr>'}).join('');
  var htmlXLS='<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"></head><body><table border="1">'+linhasHTML+'</table></body></html>';
  var blob=new Blob(['\uFEFF'+htmlXLS],{type:'application/vnd.ms-excel;charset=utf-8;'});var url=URL.createObjectURL(blob);var link=document.createElement('a');link.href=url;link.download='Titulos_Atualizacao_'+(ESTADO.hojeISO||'hoje')+'.xls';document.body.appendChild(link);link.click();document.body.removeChild(link);URL.revokeObjectURL(url);mostrarToast('Relação de '+item.titulosDetalhe.length+' título(s) baixada.');
}
function renderizarHistorico(){
  if(!ESTADO.historico.length)return '<div class="client-group" style="padding:16px;color:#64748B;">Nenhum registro de atualização da base ainda.</div>';
  var iconeDownload='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>';
  var linhas=ESTADO.historico.map(function(h){var temDetalhe=Array.isArray(h.titulosDetalhe)&&h.titulosDetalhe.length>0;var acaoHTML=temDetalhe?'<button type="button" class="btn-download-square" title="Baixar '+h.titulosDetalhe.length+' título(s)" onclick="baixarDetalhesLog(\''+h.id+'\')">'+iconeDownload+'</button>':'<span style="color:#64748B;">—</span>';return '<tr><td>'+h.dataHora+'</td><td><span class="badge-ok">'+h.tipo+'</span></td><td>'+h.descricao+'</td><td style="text-align:center;">'+acaoHTML+'</td></tr>'}).join('');
  return '<div class="client-group"><div class="table-wrap"><table><thead><tr><th style="width:140px;">Data / Hora</th><th style="width:185px;">Tipo</th><th>Descrição</th><th style="width:70px;text-align:center;">Títulos</th></tr></thead><tbody>'+linhas+'</tbody></table></div></div>';
}
function mesesNomes_(){return {'01':'Janeiro','02':'Fevereiro','03':'Março','04':'Abril','05':'Maio','06':'Junho','07':'Julho','08':'Agosto','09':'Setembro','10':'Outubro','11':'Novembro','12':'Dezembro'}}
function matchPeriodo_(isoDate,anoSel,mesSel){
  if((!anoSel||anoSel==='TODOS')&&(!mesSel||mesSel==='TODOS'))return true;
  if(!isoDate||isoDate.length<7)return false;
  var p=isoDate.split('-');
  if(anoSel&&anoSel!=='TODOS'&&p[0]!==anoSel)return false;
  if(mesSel&&mesSel!=='TODOS'&&p[1]!==mesSel)return false;
  return true;
}
function contarClientesUnicos_(lista){var m={};lista.forEach(function(t){m[chaveFiltroCliente_(t)]=true});return Object.keys(m).length}
function somarCampo_(lista,campo){return lista.reduce(function(acc,t){return acc+Number(t[campo]||0)},0)}
function setFiltroPainel(secao,campo,valor){if(secao==='interna'){if(campo==='ano')ESTADO.painelAnoInterna=valor;if(campo==='mes')ESTADO.painelMesInterna=valor}else{if(campo==='ano')ESTADO.painelAnoExterna=valor;if(campo==='mes')ESTADO.painelMesExterna=valor}renderizar()}
function toggleDrillPainel(secao,chave){if(secao==='interna')ESTADO.painelDrillInterna=(ESTADO.painelDrillInterna===chave)?'':chave;else ESTADO.painelDrillExterna=(ESTADO.painelDrillExterna===chave)?'':chave;renderizar()}
function renderizarTabelaDrill_(tituloDrill,lista,secao,campoDataRef){
  if(!lista||!lista.length)return '<div class="painel-drill"><div class="painel-drill-head"><span>'+tituloDrill+' (0 títulos)</span><button type="button" class="mini-select" onclick="toggleDrillPainel(\''+secao+'\',\'\')">Fechar ✕</button></div><div style="padding:14px;color:#64748B;">Nenhum título encontrado para este indicador e período.</div></div>';
  var ordenados=lista.slice().sort(function(a,b){return normalizarNomeClienteGrupo_(a.cliente).localeCompare(normalizarNomeClienteGrupo_(b.cliente),'pt-BR')});
  var rows=ordenados.map(function(t){
    var valRef=(t.status==='Pagamento recebido')?Number(t.valorRecebido||t.valorTitulo||0):Number(t.saldoAReceber||t.valorTitulo||0);
    var dtRef=campoDataRef&&t[campoDataRef]?t[campoDataRef].split('-').reverse().join('/'):(t.followUpFormatado||'-');
    return '<tr><td>'+t.codEstab+'</td><td><strong>'+t.cliente+'</strong> <span style="color:#64748B;">('+(t.codCliente||'-')+')</span></td><td><strong>'+t.fatura+'</strong></td><td>'+(t.nf||'-')+'</td><td>'+t.agenteCobrador+'</td><td>'+dtRef+'</td><td>'+formatarBRL(t.valorTitulo)+'</td><td><strong>'+formatarBRL(valRef)+'</strong></td><td>'+t.status+'</td></tr>';
  }).join('');
  return '<div class="painel-drill"><div class="painel-drill-head"><span>'+tituloDrill+' — '+lista.length+' título(s) · '+contarClientesUnicos_(lista)+' cliente(s)</span><button type="button" class="mini-select" onclick="toggleDrillPainel(\''+secao+'\',\'\')">Fechar ✕</button></div><div class="table-wrap"><table class="tabela-titulos"><thead><tr><th>Filial</th><th>Cliente</th><th>Fatura</th><th>NF-e</th><th>Agente Cobrador</th><th>Data Mov.</th><th>Valor Título</th><th>Valor Considerado</th><th>Status Atual</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';
}
function renderizarPainelGeral(){
  var estabsSel=ESTADO.estabsSelecionados||[];var cliSel=ESTADO.clientesSelecionados;var busca=(document.getElementById('campoBusca').value||'').trim().toLowerCase();
  var base=ESTADO.titulos.filter(function(t){
    if(estabsSel.indexOf(String(t.codEstab))===-1)return false;
    if(Array.isArray(cliSel)&&cliSel.indexOf(chaveFiltroCliente_(t))===-1)return false;
    if(busca){var alvo=(t.cliente+' '+t.codCliente+' '+t.fatura+' '+t.nf+' '+t.agenteCobrador).toLowerCase();if(alvo.indexOf(busca)===-1)return false}
    return true;
  });
  var mapaAnos={};
  base.forEach(function(t){[t.followUpInclusaoBase,t.dataPagamento,t.dataTransferenciaExterna,t.dataDevolucaoAssessoria,t.vencimento].forEach(function(dt){if(dt&&dt.length>=4)mapaAnos[dt.slice(0,4)]=true})});
  var anosOrdenados=Object.keys(mapaAnos).sort().reverse();var mesesMap=mesesNomes_();var mesesKeys=Object.keys(mesesMap).sort();
  function montarSelectsPeriodo(secao,anoAtual,mesAtual){
    var optsAno='<option value="TODOS"'+(anoAtual==='TODOS'?' selected':'')+'>Ano: Todos</option>'+anosOrdenados.map(function(a){return '<option value="'+a+'"'+(anoAtual===a?' selected':'')+'>'+a+'</option>'}).join('');
    var optsMes='<option value="TODOS"'+(mesAtual==='TODOS'?' selected':'')+'>Mês: Todos</option>'+mesesKeys.map(function(m){return '<option value="'+m+'"'+(mesAtual===m?' selected':'')+'>'+mesesMap[m]+'</option>'}).join('');
    return '<div style="display:flex;gap:8px;align-items:center;"><select class="mini-select" onchange="setFiltroPainel(\''+secao+'\',\'mes\',this.value)">'+optsMes+'</select><select class="mini-select" onchange="setFiltroPainel(\''+secao+'\',\'ano\',this.value)">'+optsAno+'</select></div>';
  }
  var intEmAberto=base.filter(function(t){return t.tipoCobranca==='Cobrança Interna'&&t.status!=='Pagamento recebido'&&Number(t.saldoAReceber||0)>0});
  var intEntraram=base.filter(function(t){return (t.tipoCobranca==='Cobrança Interna'||Boolean(t.dataTransferenciaExterna))&&matchPeriodo_(t.followUpInclusaoBase,ESTADO.painelAnoInterna,ESTADO.painelMesInterna)});
  var intPagos=base.filter(function(t){return t.tipoCobranca==='Cobrança Interna'&&t.status==='Pagamento recebido'&&matchPeriodo_(t.dataPagamento,ESTADO.painelAnoInterna,ESTADO.painelMesInterna)});
  var intSaidosParaExterna=base.filter(function(t){if(t.tipoCobranca!=='Cobrança Externa'&&t.tipoCobranca!=='Devolvidos Assessoria')return false;return matchPeriodo_(t.dataTransferenciaExterna||t.followUpInclusaoBase,ESTADO.painelAnoInterna,ESTADO.painelMesInterna)});
  var drillIntHTML='';
  if(ESTADO.painelDrillInterna==='abertos')drillIntHTML=renderizarTabelaDrill_('Cobrança Interna — Em Aberto (Falta Receber)',intEmAberto,'interna','vencimento');
  else if(ESTADO.painelDrillInterna==='entraram')drillIntHTML=renderizarTabelaDrill_('Protestos que Entraram (Data Inclusão na Base)',intEntraram,'interna','followUpInclusaoBase');
  else if(ESTADO.painelDrillInterna==='pagos')drillIntHTML=renderizarTabelaDrill_('Pagos na Cobrança Interna (Pagamento Recebido)',intPagos,'interna','dataPagamento');
  else if(ESTADO.painelDrillInterna==='enviados')drillIntHTML=renderizarTabelaDrill_('Saíram da Interna -> Enviados para Assessoria',intSaidosParaExterna,'interna','dataTransferenciaExterna');
  var secaoInternaHTML='<div class="painel-section"><div class="painel-section-head"><div><div class="painel-section-title">1. Cobrança Interna (Bancos) — Entradas vs. Pagamentos</div><div class="painel-section-sub">Clique em qualquer cartão para abrir a relação detalhada de clientes e títulos</div></div>'+montarSelectsPeriodo('interna',ESTADO.painelAnoInterna,ESTADO.painelMesInterna)+'</div><div class="painel-cards-grid"><div class="painel-card'+(ESTADO.painelDrillInterna==='abertos'?' ativo':'')+'" onclick="toggleDrillPainel(\'interna\',\'abertos\')"><div class="painel-card-top"><span class="painel-card-label">Em Cobrança Conosco (Falta)</span></div><div class="painel-card-val">'+formatarBRL(somarCampo_(intEmAberto,'saldoAReceber'))+'</div><div class="painel-card-meta"><strong>'+intEmAberto.length+'</strong> título(s) · <strong>'+contarClientesUnicos_(intEmAberto)+'</strong> cliente(s)</div></div><div class="painel-card'+(ESTADO.painelDrillInterna==='entraram'?' ativo':'')+'" onclick="toggleDrillPainel(\'interna\',\'entraram\')"><div class="painel-card-top"><span class="painel-card-label">Protestos que Entraram</span></div><div class="painel-card-val">'+formatarBRL(somarCampo_(intEntraram,'valorTitulo'))+'</div><div class="painel-card-meta"><strong>'+intEntraram.length+'</strong> título(s) · <strong>'+contarClientesUnicos_(intEntraram)+'</strong> cliente(s) (pela inclusão)</div></div><div class="painel-card'+(ESTADO.painelDrillInterna==='pagos'?' ativo':'')+'" onclick="toggleDrillPainel(\'interna\',\'pagos\')"><div class="painel-card-top"><span class="painel-card-label">Recebemos da Cobrança Interna</span></div><div class="painel-card-val" style="color:#15803D;">'+formatarBRL(somarCampo_(intPagos,'valorTitulo'))+'</div><div class="painel-card-meta"><strong>'+intPagos.length+'</strong> título(s) · <strong>'+contarClientesUnicos_(intPagos)+'</strong> cliente(s) pagos</div></div><div class="painel-card'+(ESTADO.painelDrillInterna==='enviados'?' ativo':'')+'" onclick="toggleDrillPainel(\'interna\',\'enviados\')"><div class="painel-card-top"><span class="painel-card-label">Saíram p/ Assessoria (Externa)</span></div><div class="painel-card-val">'+formatarBRL(somarCampo_(intSaidosParaExterna,'valorTitulo'))+'</div><div class="painel-card-meta"><strong>'+intSaidosParaExterna.length+'</strong> título(s) · <strong>'+contarClientesUnicos_(intSaidosParaExterna)+'</strong> cliente(s)</div></div></div>'+drillIntHTML+'</div>';
  var extAtivos=base.filter(function(t){return t.tipoCobranca==='Cobrança Externa'&&t.status!=='Pagamento recebido'&&Number(t.saldoAReceber||0)>0});
  var extEnviados=base.filter(function(t){if(t.tipoCobranca!=='Cobrança Externa'&&t.tipoCobranca!=='Devolvidos Assessoria')return false;return matchPeriodo_(t.dataTransferenciaExterna||t.followUpInclusaoBase,ESTADO.painelAnoExterna,ESTADO.painelMesExterna)});
  var extDevolvidos=base.filter(function(t){if(t.tipoCobranca!=='Devolvidos Assessoria')return false;return matchPeriodo_(t.dataDevolucaoAssessoria||t.followUpInclusaoBase,ESTADO.painelAnoExterna,ESTADO.painelMesExterna)});
  var extPagos=base.filter(function(t){return (t.tipoCobranca==='Cobrança Externa'||t.tipoCobranca==='Devolvidos Assessoria')&&t.status==='Pagamento recebido'&&matchPeriodo_(t.dataPagamento,ESTADO.painelAnoExterna,ESTADO.painelMesExterna)});
  var drillExtHTML='';
  if(ESTADO.painelDrillExterna==='ativos')drillExtHTML=renderizarTabelaDrill_('Ativos na Assessoria (Cobrança Externa em Aberto)',extAtivos,'externa','vencimento');
  else if(ESTADO.painelDrillExterna==='enviados')drillExtHTML=renderizarTabelaDrill_('Enviados para Assessoria no Período',extEnviados,'externa','dataTransferenciaExterna');
  else if(ESTADO.painelDrillExterna==='devolvidos')drillExtHTML=renderizarTabelaDrill_('Devolvidos pela Assessoria para Nós',extDevolvidos,'externa','dataDevolucaoAssessoria');
  else if(ESTADO.painelDrillExterna==='pagos')drillExtHTML=renderizarTabelaDrill_('Recebemos das Assessorias (Pagamento Recebido)',extPagos,'externa','dataPagamento');
  var secaoExternaHTML='<div class="painel-section"><div class="painel-section-head"><div><div class="painel-section-title">2. Assessorias e Cobrança Externa — Enviados, Devolvidos e Pagos</div><div class="painel-section-sub">Clique em qualquer cartão para abrir a relação detalhada de clientes e títulos</div></div>'+montarSelectsPeriodo('externa',ESTADO.painelAnoExterna,ESTADO.painelMesExterna)+'</div><div class="painel-cards-grid"><div class="painel-card'+(ESTADO.painelDrillExterna==='ativos'?' ativo':'')+'" onclick="toggleDrillPainel(\'externa\',\'ativos\')"><div class="painel-card-top"><span class="painel-card-label">Estão na Assessoria (Atual)</span></div><div class="painel-card-val">'+formatarBRL(somarCampo_(extAtivos,'saldoAReceber'))+'</div><div class="painel-card-meta"><strong>'+extAtivos.length+'</strong> título(s) · <strong>'+contarClientesUnicos_(extAtivos)+'</strong> cliente(s) em aberto</div></div><div class="painel-card'+(ESTADO.painelDrillExterna==='enviados'?' ativo':'')+'" onclick="toggleDrillPainel(\'externa\',\'enviados\')"><div class="painel-card-top"><span class="painel-card-label">Foram Enviados p/ Assessoria</span></div><div class="painel-card-val">'+formatarBRL(somarCampo_(extEnviados,'valorTitulo'))+'</div><div class="painel-card-meta"><strong>'+extEnviados.length+'</strong> título(s) · <strong>'+contarClientesUnicos_(extEnviados)+'</strong> cliente(s)</div></div><div class="painel-card'+(ESTADO.painelDrillExterna==='devolvidos'?' ativo':'')+'" onclick="toggleDrillPainel(\'externa\',\'devolvidos\')"><div class="painel-card-top"><span class="painel-card-label">Devolvidos pela Assessoria</span></div><div class="painel-card-val" style="color:#B91C1C;">'+formatarBRL(somarCampo_(extDevolvidos,'saldoAReceber'))+'</div><div class="painel-card-meta"><strong>'+extDevolvidos.length+'</strong> título(s) · <strong>'+contarClientesUnicos_(extDevolvidos)+'</strong> cliente(s)</div></div><div class="painel-card'+(ESTADO.painelDrillExterna==='pagos'?' ativo':'')+'" onclick="toggleDrillPainel(\'externa\',\'pagos\')"><div class="painel-card-top"><span class="painel-card-label">Recebemos das Assessorias</span></div><div class="painel-card-val" style="color:#15803D;">'+formatarBRL(somarCampo_(extPagos,'valorTitulo'))+'</div><div class="painel-card-meta"><strong>'+extPagos.length+'</strong> título(s) · <strong>'+contarClientesUnicos_(extPagos)+'</strong> cliente(s) pagos</div></div></div>'+drillExtHTML+'</div>';
  var faixasAging={};var totalSaldoInt=0;
  intEmAberto.forEach(function(t){var ag=t.aging||'Sem vencimento';var s=Number(t.saldoAReceber||0);if(!faixasAging[ag])faixasAging[ag]={qtd:0,saldo:0};faixasAging[ag].qtd++;faixasAging[ag].saldo+=s;totalSaldoInt+=s});
  var linhasAging=Object.keys(faixasAging).sort().map(function(k){var pct=totalSaldoInt>0?((faixasAging[k].saldo/totalSaldoInt)*100).toFixed(1):'0.0';return '<tr><td>'+k+'</td><td style="text-align:right;">'+faixasAging[k].qtd+'</td><td style="text-align:right;"><strong>'+formatarBRL(faixasAging[k].saldo)+'</strong></td><td style="text-align:right;">'+pct+'%</td></tr>'}).join('')||'<tr><td colspan="4" style="color:#64748B;">Sem saldo interno em aberto.</td></tr>';
  var devedoresMap={};
  intEmAberto.forEach(function(t){var ch=chaveFiltroCliente_(t);if(!devedoresMap[ch])devedoresMap[ch]={cliente:t.cliente||'SEM CLIENTE',qtd:0,saldo:0};devedoresMap[ch].qtd++;devedoresMap[ch].saldo+=Number(t.saldoAReceber||0)});
  var top10=Object.keys(devedoresMap).map(function(k){return devedoresMap[k]}).sort(function(a,b){return b.saldo-a.saldo}).slice(0,10);
  var linhasTop10=top10.length?top10.map(function(d){var pct=totalSaldoInt>0?((d.saldo/totalSaldoInt)*100):0;return '<tr><td><strong>'+d.cliente+'</strong><div class="bar-track"><div class="bar-fill" style="width:'+Math.min(100,pct).toFixed(1)+'%"></div></div></td><td style="text-align:right;">'+d.qtd+'</td><td style="text-align:right;"><strong>'+formatarBRL(d.saldo)+'</strong></td><td style="text-align:right;">'+pct.toFixed(1)+'%</td></tr>'}).join(''):'<tr><td colspan="4" style="color:#64748B;">Sem devedores internos em aberto.</td></tr>';
  var agentesExtMap={};var totalSaldoExt=0;
  extAtivos.concat(base.filter(function(t){return t.tipoCobranca==='Devolvidos Assessoria'&&t.status!=='Pagamento recebido'&&Number(t.saldoAReceber||0)>0})).forEach(function(t){var ag=t.agenteCobrador||'SEM AGENTE';var s=Number(t.saldoAReceber||0);if(!agentesExtMap[ag])agentesExtMap[ag]={qtd:0,valorTitulo:0,saldo:0};agentesExtMap[ag].qtd++;agentesExtMap[ag].valorTitulo+=Number(t.valorTitulo||0);agentesExtMap[ag].saldo+=s;totalSaldoExt+=s});
  var linhasAgentesExt=Object.keys(agentesExtMap).sort().map(function(ag){return '<tr><td>'+ag+'</td><td style="text-align:right;">'+agentesExtMap[ag].qtd+'</td><td style="text-align:right;">'+formatarBRL(agentesExtMap[ag].valorTitulo)+'</td><td style="text-align:right;"><strong>'+formatarBRL(agentesExtMap[ag].saldo)+'</strong></td></tr>'}).join('')||'<tr><td colspan="4" style="color:#64748B;">Sem títulos em assessoria/devolvidos.</td></tr>';
  var filiaisMap={};
  base.filter(function(t){return t.status!=='Pagamento recebido'&&Number(t.saldoAReceber||0)>0}).forEach(function(t){var f=String(t.codEstab||'-');if(!filiaisMap[f])filiaisMap[f]={interna:0,externa:0,devolvidos:0,total:0};var s=Number(t.saldoAReceber||0);if(t.tipoCobranca==='Cobrança Interna')filiaisMap[f].interna+=s;else if(t.tipoCobranca==='Devolvidos Assessoria')filiaisMap[f].devolvidos+=s;else filiaisMap[f].externa+=s;filiaisMap[f].total+=s});
  var linhasFiliais=Object.keys(filiaisMap).sort().map(function(f){return '<tr><td><strong>Filial '+f+'</strong></td><td style="text-align:right;">'+formatarBRL(filiaisMap[f].interna)+'</td><td style="text-align:right;">'+formatarBRL(filiaisMap[f].externa)+'</td><td style="text-align:right;">'+formatarBRL(filiaisMap[f].devolvidos)+'</td><td style="text-align:right;"><strong>'+formatarBRL(filiaisMap[f].total)+'</strong></td></tr>'}).join('')||'<tr><td colspan="5" style="color:#64748B;">Sem saldos em aberto.</td></tr>';
  var safrasFixas=[{ano:'2024',valorTitulo:322877.09,valorRecebido:322877.09,saldoPendente:0},{ano:'2025',valorTitulo:104568.24,valorRecebido:104568.24,saldoPendente:0}];
  var safrasDinamicasMap={};
  base.filter(function(t){return t.tipoCobranca==='Cobrança Interna'||Boolean(t.dataTransferenciaExterna)}).forEach(function(t){var anoRef=(t.anoInclusao||(t.followUpInclusaoBase&&t.followUpInclusaoBase.slice(0,4))||(t.vencimento&&t.vencimento.slice(0,4))||'2026');if(anoRef==='2024'||anoRef==='2025')return;if(!safrasDinamicasMap[anoRef])safrasDinamicasMap[anoRef]={ano:anoRef,valorTitulo:0,valorRecebido:0,saldoPendente:0};var vTit=Number(t.valorTitulo||0);var isPago=(t.status==='Pagamento recebido');var saldo=isPago?0:Number(t.saldoAReceber||0);var vRec=isPago?vTit:Number(t.valorRecebido||0);safrasDinamicasMap[anoRef].valorTitulo+=vTit;safrasDinamicasMap[anoRef].valorRecebido+=vRec;safrasDinamicasMap[anoRef].saldoPendente+=saldo});
  if(!safrasDinamicasMap['2026'])safrasDinamicasMap['2026']={ano:'2026',valorTitulo:0,valorRecebido:0,saldoPendente:0};
  var todasSafras=safrasFixas.concat(Object.keys(safrasDinamicasMap).sort().map(function(a){return safrasDinamicasMap[a]}));
  var totSafraTitulo=0,totSafraRecebido=0,totSafraPendente=0;
  var linhasSafra=todasSafras.map(function(s){totSafraTitulo+=s.valorTitulo;totSafraRecebido+=s.valorRecebido;totSafraPendente+=s.saldoPendente;var pct=s.valorTitulo>0?((s.valorRecebido/s.valorTitulo)*100):0;var pctTxt=(Math.abs(pct-100)<0.005)?'100%':pct.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';var pendTxt=Math.abs(s.saldoPendente)<0.005?'-':formatarNumeroTabela(s.saldoPendente);return '<tr><td><strong>'+s.ano+'</strong></td><td style="text-align:right;">'+formatarNumeroTabela(s.valorTitulo)+'</td><td style="text-align:right;">'+formatarNumeroTabela(s.valorRecebido)+'</td><td style="text-align:right;">'+pendTxt+'</td><td style="text-align:right;"><strong>'+pctTxt+'</strong></td></tr>'}).join('');
  var pctTotalSafra=totSafraTitulo>0?((totSafraRecebido/totSafraTitulo)*100):0;
  var secaoSafraHTML='<div class="painel-section"><div class="painel-section-head"><div><div class="painel-section-title">Cobrança Interna — % de Recuperação da Safra</div><div class="painel-section-sub">2024 e 2025 consolidados (100% recuperados) · 2026 atualizado automaticamente conforme a base</div></div></div><div class="table-wrap"><table><thead><tr><th>Ano</th><th style="text-align:right;">Valor do Título</th><th style="text-align:right;">Valor Recebido</th><th style="text-align:right;">Saldo Pendente</th><th style="text-align:right;">% de Recuperação da Safra</th></tr></thead><tbody>'+linhasSafra+'</tbody><tfoot><tr style="background:var(--bg-muted);font-weight:700;"><td>TOTAL GERAL</td><td style="text-align:right;">'+formatarNumeroTabela(totSafraTitulo)+'</td><td style="text-align:right;">'+formatarNumeroTabela(totSafraRecebido)+'</td><td style="text-align:right;">'+(Math.abs(totSafraPendente)<0.005?'-':formatarNumeroTabela(totSafraPendente))+'</td><td style="text-align:right;">'+pctTotalSafra.toFixed(0)+'%</td></tr></tfoot></table></div></div>';
  var gridsAnaliticos='<div class="painel-two-col"><div class="painel-section" style="margin-bottom:0;"><div class="painel-section-head"><div><div class="painel-section-title">Aging — Cobrança Interna em Aberto</div><div class="painel-section-sub">Distribuição do saldo interno por faixa de atraso</div></div></div><div class="table-wrap"><table><thead><tr><th>Faixa de Aging</th><th style="text-align:right;">Títulos</th><th style="text-align:right;">Saldo a Receber</th><th style="text-align:right;">%</th></tr></thead><tbody>'+linhasAging+'</tbody><tfoot><tr style="background:var(--bg-muted);font-weight:700;"><td>Total Interno</td><td style="text-align:right;">'+intEmAberto.length+'</td><td style="text-align:right;">'+formatarBRL(totalSaldoInt)+'</td><td style="text-align:right;">100%</td></tr></tfoot></table></div></div><div class="painel-section" style="margin-bottom:0;"><div class="painel-section-head"><div><div class="painel-section-title">Top 10 Devedores — Cobrança Interna</div><div class="painel-section-sub">Maiores saldos internos pendentes</div></div></div><div class="table-wrap"><table><thead><tr><th>Cliente</th><th style="text-align:right;">Títulos</th><th style="text-align:right;">Saldo</th><th style="text-align:right;">%</th></tr></thead><tbody>'+linhasTop10+'</tbody></table></div></div></div><div class="painel-two-col"><div class="painel-section" style="margin-bottom:0;"><div class="painel-section-head"><div><div class="painel-section-title">Cobrança Externa & Devolvidos por Assessoria</div><div class="painel-section-sub">Saldo atual em aberto por agente cobrador</div></div></div><div class="table-wrap"><table><thead><tr><th>Assessoria / Agente</th><th style="text-align:right;">Títulos</th><th style="text-align:right;">Valor Título</th><th style="text-align:right;">Saldo a Receber</th></tr></thead><tbody>'+linhasAgentesExt+'</tbody><tfoot><tr style="background:var(--bg-muted);font-weight:700;"><td>Total Externa + Devolvidos</td><td style="text-align:right;">'+(extAtivos.length+base.filter(function(t){return t.tipoCobranca==='Devolvidos Assessoria'&&t.status!=='Pagamento recebido'&&Number(t.saldoAReceber||0)>0}).length)+'</td><td style="text-align:right;">—</td><td style="text-align:right;">'+formatarBRL(totalSaldoExt)+'</td></tr></tfoot></table></div></div><div class="painel-section" style="margin-bottom:0;"><div class="painel-section-head"><div><div class="painel-section-title">Saldo em Aberto por Filial</div><div class="painel-section-sub">Comparativo Interna vs. Externa vs. Devolvidos</div></div></div><div class="table-wrap"><table><thead><tr><th>Filial</th><th style="text-align:right;">Interna</th><th style="text-align:right;">Externa</th><th style="text-align:right;">Devolvidos</th><th style="text-align:right;">Total</th></tr></thead><tbody>'+linhasFiliais+'</tbody></table></div></div></div>';
  return secaoInternaHTML+secaoExternaHTML+secaoSafraHTML+gridsAnaliticos;
}
function renderizar(){
  atualizarContadoresHistStatus();
  var kpisBox=document.getElementById('kpisArea');
  var filtroStatusBox=document.getElementById('filtroStatusContainer');
  var filtroHistBox=document.getElementById('filtroHistStatusContainer');
  if(kpisBox)kpisBox.style.display=(ESTADO.abaAtiva==='painel')?'none':'grid';
  if(filtroStatusBox)filtroStatusBox.style.display=(ESTADO.abaAtiva==='cobranca_hist'||ESTADO.abaAtiva==='painel')?'none':'inline-block';
  if(filtroHistBox)filtroHistBox.style.display=(ESTADO.abaAtiva==='painel')?'none':'inline-block';
  renderizarKPIs();
  var area=document.getElementById('conteudoDinamico');
  if(ESTADO.abaAtiva==='painel'){area.innerHTML=renderizarPainelGeral();return}
  if(ESTADO.abaAtiva==='cobranca_hist'){area.innerHTML=renderizarAcompanhamentoClientes();return}
  if(ESTADO.abaAtiva==='historico'){area.innerHTML=renderizarHistorico();return}
  area.innerHTML=renderizarAgrupadoPorCliente(getTitulosFiltrados());
  setTimeout(sincronizarScrollTabelas,0);
}
function salvarCampo(idTitulo,campo,valor){
  var payload={};payload[campo]=valor;mostrarToast('Salvando alteração...');
  apiPost('atualizarTitulo',{idTitulo:idTitulo,atualizacoes:payload}).then(function(res){if(res&&res.sucesso){mostrarToast('Alteração salva com sucesso!');carregarBase()}}).catch(function(err){mostrarToast('Erro ao salvar: '+err.message)});
}
function lerFicheiroPlanilha(event,modo){
  var file=event.target.files[0];if(!file)return;
  if(typeof XLSX==='undefined'){mostrarToast('Erro: biblioteca de leitura Excel não carregou.');return}
  mostrarToast('Lendo arquivo: '+file.name+'...');
  var reader=new FileReader();
  reader.onload=function(e){try{var data=new Uint8Array(e.target.result);var workbook=XLSX.read(data,{type:'array',cellDates:false});var nomeAba=workbook.SheetNames[0];if(modo==='ANTIGA'){for(var i=0;i<workbook.SheetNames.length;i++){if(workbook.SheetNames[i].toLowerCase().indexOf('base protesto')!==-1){nomeAba=workbook.SheetNames[i];break}}}var worksheet=workbook.Sheets[nomeAba];var matriz=XLSX.utils.sheet_to_json(worksheet,{header:1,raw:true,defval:''});despacharMatriz(matriz,modo)}catch(err){mostrarToast('Erro ao ler Excel: '+err.message)}};
  reader.readAsArrayBuffer(file);event.target.value='';
}
function despacharMatriz(matriz,modo){
  if(!matriz||!matriz.length){mostrarToast('A planilha selecionada está vazia.');return}
  if(modo==='ANTIGA')enviarLotesAntiga(matriz);else{var limpos=limparERPNoNavegador(matriz);if(!limpos.length){mostrarToast('Nenhum título válido encontrado na planilha ERP.');return}enviarLotesERP(limpos)}
}
function limparERPNoNavegador(matriz){
  var titulosLimpos=[];var ultimo=null;
  for(var i=0;i<matriz.length;i++){var row=matriz[i];if(!row||!Array.isArray(row))continue;var codEstabRaw=row[0];var codCliente=String(row[2]||'').trim();var cliente=String(row[3]||'').trim();var nroDocumento=String(row[6]||'').trim();var nroDocOrigem=String(row[7]||'').trim();var agenteCobrador=String(row[8]||'').trim();if(String(codEstabRaw||'').trim().toLowerCase()==='cod estab')continue;var codEstab=String(codEstabRaw||'').trim().replace(/^0+/,'');var temPrincipal=Boolean(codEstab&&nroDocumento);if(temPrincipal){var nfs=nroDocOrigem?[nroDocOrigem]:[];ultimo={codEstab:codEstab,codCliente:codCliente,cliente:cliente,fatura:nroDocumento,nfs:nfs,nfTexto:nfs.join(' / '),agenteCobrador:agenteCobrador,emissao:row[10],vencimento:row[11],valorTitulo:row[14],valorRecebido:row[17],saldoAReceber:row[18]};titulosLimpos.push(ultimo)}else if(ultimo&&nroDocOrigem&&nroDocOrigem.toLowerCase()!=='nro doc origem'){if(ultimo.nfs.indexOf(nroDocOrigem)===-1){ultimo.nfs.push(nroDocOrigem);ultimo.nfTexto=ultimo.nfs.join(' / ')}}}
  return titulosLimpos;
}
function enviarLotesAntiga(matriz){
  var tamanhoLote=250;var indice=0;var totalAdd=0;var totalExist=0;
  function proximo(){
    if(indice>=matriz.length){
      apiPost('registrarLogImportacao',{tipo:'Atualização da base',descricao:'Base Protesto importada: '+totalAdd+' título(s) incluído(s) ('+totalExist+' atualizado(s)/existente(s)).'}).finally(function(){mostrarToast('Importação concluída: '+totalAdd+' novo(s), '+totalExist+' atualizado(s)/existente(s).');carregarBase()});
      return;
    }
    var lote=matriz.slice(indice,indice+tamanhoLote);var pct=Math.min(100,Math.round(((indice+lote.length)/matriz.length)*100));mostrarToast('Importando Base Protesto... '+pct+'%');
    apiPost('importarPlanilhaAntiga',{linhasMatriz:lote,registrarLogFinal:false}).then(function(res){totalAdd+=Number(res.adicionados||0);totalExist+=Number(res.jaExistentes||0);indice+=tamanhoLote;proximo()}).catch(function(err){mostrarToast('Erro ao importar: '+err.message)});
  }
  proximo();
}
function enviarLotesERP(listaLimpa){
  var tamanhoLote=250;var indice=0;var totalAdd=0;var totalExist=0;var totalTransf=0;var totalDev=0;var totalPagos=0;
  var todasChaves=listaLimpa.map(function(item){return String(item.codEstab||'').trim().replace(/^0+/,'')+'|'+String(item.fatura||'').trim().toUpperCase()}).filter(function(k){return k.length>1});
  function proximo(){
    if(indice>=listaLimpa.length){
      apiPost('registrarLogImportacao',{tipo:'Atualização da base',descricao:'Atualização em '+(ESTADO.hojeFormatado||'')+': '+totalAdd+' incluído(s), '+totalExist+' atualizado(s), '+totalTransf+' transferido(s) p/ externa e '+totalPagos+' marcado(s) como pago.'}).finally(function(){mostrarToast('Atualização concluída: '+totalTransf+' transferido(s), '+totalDev+' devolvido(s), '+totalPagos+' marcado(s) como pago.');carregarBase()});
      return;
    }
    var lote=listaLimpa.slice(indice,indice+tamanhoLote);var ehUltimo=(indice+tamanhoLote>=listaLimpa.length);var pct=Math.min(100,Math.round(((indice+lote.length)/listaLimpa.length)*100));mostrarToast('Atualizando base com relatório novo... '+pct+'%');
    apiPost('importarTitulosERPLimpos',{listaTitulosLimpos:lote,registrarLogFinal:false,encerrarLote:ehUltimo,chavesCompletas:ehUltimo?todasChaves:[]}).then(function(res){totalAdd+=Number(res.adicionados||0);totalExist+=Number(res.jaExistentes||0);totalTransf+=Number(res.transferidos||0);totalDev+=Number(res.devolvidos||0);totalPagos+=Number(res.baixadosPagos||0);indice+=tamanhoLote;proximo()}).catch(function(err){mostrarToast('Erro ao atualizar: '+err.message)});
  }
  proximo();
}
function exportarFechamentoXLS(){
  var carteira=ESTADO.abaAtiva==='interna'?'Cobrança Interna':(ESTADO.abaAtiva==='externa'?'Cobrança Externa':(ESTADO.abaAtiva==='devolvidos'?'Devolvidos Assessoria':'TODAS'));
  mostrarToast('Gerando planilha de fechamento...');
  apiPost('gerarMatrizFechamentoMensal',{filtroCarteira:carteira}).then(function(matriz){
    if(!matriz||!matriz.length){mostrarToast('Sem dados para exportar.');return}
    var linhasHTML=matriz.map(function(linha,idxLinha){var tag=idxLinha===0?'th':'td';var celulas=linha.map(function(cell){var val=(cell===undefined||cell===null)?'':String(cell);var escapado=val.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');return '<'+tag+'>'+escapado+'</'+tag+'>'}).join('');return '<tr>'+celulas+'</tr>'}).join('');
    var htmlXLS='<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"></head><body><table border="1">'+linhasHTML+'</table></body></html>';
    var blob=new Blob(['\uFEFF'+htmlXLS],{type:'application/vnd.ms-excel;charset=utf-8;'});var url=URL.createObjectURL(blob);var link=document.createElement('a');link.href=url;link.download='Base_Protesto_Fechamento_'+(ESTADO.hojeISO||'hoje')+'.xls';document.body.appendChild(link);link.click();document.body.removeChild(link);URL.revokeObjectURL(url);mostrarToast('Planilha de fechamento (.XLS) exportada!');
  }).catch(function(err){mostrarToast('Erro ao exportar: '+err.message)});
}
window.addEventListener('DOMContentLoaded',function(){document.getElementById('inputSenha').focus()});
</script>
</body>
</html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/db") {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", {
          status: 405,
          headers: SEC_HEADERS
        });
      }

      let body = {};
      try {
        body = await request.json();
      } catch (e) {
        return new Response(JSON.stringify({ error: "JSON inválido." }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...SEC_HEADERS }
        });
      }

      const senha = request.headers.get("x-senha") || body.senha || "";
      if (!env.SENHA_ACESSO || senha !== env.SENHA_ACESSO) {
        return new Response(JSON.stringify({ error: "Senha incorreta." }), {
          status: 401,
          headers: { "Content-Type": "application/json", ...SEC_HEADERS }
        });
      }

      if (!env.KV) {
        return new Response(JSON.stringify({ error: "Banco KV não vinculado nas configurações (binding KV)." }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...SEC_HEADERS }
        });
      }

      const data = await obterBancoKV_(env);
      const acao = String(body.acao || "obterDadosApp");
      let resultado = null;
      let precisaSalvar = false;

      if (acao === "obterDadosApp") {
        resultado = montarDadosApp_(data);
        precisaSalvar = true;
      } else if (acao === "atualizarTitulo") {
        resultado = atualizarTitulo_(data, body.idTitulo, body.atualizacoes || {});
        precisaSalvar = Boolean(resultado.sucesso);
      } else if (acao === "atualizarAcompanhamentoCliente") {
        resultado = atualizarAcompanhamentoCliente_(data, body.chaveCliente, body.atualizacoes || {});
        precisaSalvar = Boolean(resultado.sucesso);
      } else if (acao === "importarPlanilhaERP") {
        const extraidos = limparLinhasPlanilha_(body.linhasMatriz || []);
        resultado = importarTitulosERPLimpos_(data, extraidos, true);
        precisaSalvar = Boolean(resultado.sucesso);
      } else if (acao === "importarTitulosERPLimpos") {
        resultado = importarTitulosERPLimpos_(data, body.listaTitulosLimpos || [], body.registrarLogFinal, body.encerrarLote, body.chavesCompletas);
        precisaSalvar = Boolean(resultado.sucesso);
      } else if (acao === "importarPlanilhaAntiga") {
        resultado = importarPlanilhaAntiga_(data, body.linhasMatriz || [], body.registrarLogFinal);
        precisaSalvar = Boolean(resultado.sucesso);
      } else if (acao === "registrarLogImportacao") {
        data.historico.unshift({
          id: "log_" + Date.now(),
          dataHora: getAgoraBR_(),
          tipo: body.tipo || "Atualização da base",
          descricao: body.descricao || "",
          titulosDetalhe: []
        });
        sincronizarAcompanhamentoClientes_(data);
        resultado = true;
        precisaSalvar = true;
      } else if (acao === "limparBaseCompleta") {
        resultado = limparBaseCompleta_(data);
        precisaSalvar = true;
      } else if (acao === "gerarMatrizFechamentoMensal") {
        resultado = gerarMatrizFechamentoMensal_(data, body.filtroCarteira || "TODAS");
      } else {
        return new Response(JSON.stringify({ error: "Ação desconhecida: " + acao }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...SEC_HEADERS }
        });
      }

      if (precisaSalvar) {
        await salvarBancoKV_(env, data);
      }

      return new Response(JSON.stringify(resultado), {
        headers: { "Content-Type": "application/json", ...SEC_HEADERS }
      });
    }

    return new Response(HTML_PAGE, {
      headers: { "Content-Type": "text/html; charset=utf-8", ...SEC_HEADERS }
    });
  }
};
