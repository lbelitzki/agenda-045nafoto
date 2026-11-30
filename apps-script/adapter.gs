/**
 * @OnlyCurrentDoc
 * (Segurança: o script só tem permissão para ESTA planilha, não para as outras do seu Google Drive.)
 */

/* =========================================================================
 * Agenda da Equipe 045nafoto — API na Planilha Google (Apps Script)
 *
 * O e-mail e a senha do administrador principal NÃO ficam aqui: ficam no
 * arquivo Config.gs do mesmo projeto (veja apps-script/Config.gs).
 * Assim, para atualizar o sistema, basta colar este Code.gs por cima.
 *
 * Depois de colar: Implantar > Gerenciar implantações > lápis > Nova versão.
 * ========================================================================= */

var ABAS = { membros: 'Membros', eventos: 'Eventos', escalas: 'Escalas' };

function doGet() {
  return ContentService.createTextOutput('API da Agenda 045nafoto ativa.');
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var req = JSON.parse(e.postData.contents);
    var db = PlanilhaDB();
    var ctx = {
      adminEmail: ADMIN.email, adminSenha: ADMIN.senha, adminNome: ADMIN.nome,
      hoje: Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd')
    };
    var res = Core.handle(db, ctx, req.acao, req.credenciais, req.dados);
    db.flush();
    return saida({ ok: true, dados: res });
  } catch (err) {
    return saida({ ok: false, erro: err.publico ? err.message : 'Erro no servidor: ' + err.message });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function saida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fuso() { return Session.getScriptTimeZone() || 'America/Sao_Paulo'; }

/** Rode uma vez pelo editor para criar as abas. */
function configurar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(ABAS).forEach(function (t) {
    var sh = ss.getSheetByName(ABAS[t]) || ss.insertSheet(ABAS[t]);
    var cols = Core.TABELAS[t];
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold')
      .setBackground('#14202E').setFontColor('#FFFFFF');
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
    sh.setFrozenRows(1);
  });
  var padrao = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
  if (padrao && ss.getSheets().length > 3) ss.deleteSheet(padrao);
}

function PlanilhaDB() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var cache = {}, sujo = {};

  function aba(t) {
    var sh = ss.getSheetByName(ABAS[t]);
    var cols = Core.TABELAS[t];
    if (!sh) sh = ss.insertSheet(ABAS[t]);
    // Cria/atualiza o cabeçalho (ex.: coluna "admin" adicionada depois)
    var cab = sh.getRange(1, 1, 1, cols.length);
    if (cab.getValues()[0].join('|') !== cols.join('|')) {
      cab.setValues([cols]).setFontWeight('bold').setBackground('#14202E').setFontColor('#FFFFFF');
    }
    return sh;
  }
  function celula(v) {
    if (v instanceof Date) {
      return v.getFullYear() < 1900
        ? Utilities.formatDate(v, fuso(), 'HH:mm')
        : Utilities.formatDate(v, fuso(), 'yyyy-MM-dd');
    }
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    return v === null || v === undefined ? '' : String(v);
  }

  return {
    all: function (t) {
      if (!cache[t]) {
        var sh = aba(t), cols = Core.TABELAS[t], ult = sh.getLastRow();
        var linhas = ult > 1 ? sh.getRange(2, 1, ult - 1, cols.length).getValues() : [];
        cache[t] = linhas.filter(function (r) { return r[0] !== ''; }).map(function (r) {
          var o = {};
          cols.forEach(function (c, i) { o[c] = celula(r[i]); });
          return o;
        });
      }
      return cache[t];
    },
    set: function (t, arr) { cache[t] = arr; sujo[t] = true; },
    save: function (t) { sujo[t] = true; },
    flush: function () {
      Object.keys(sujo).forEach(function (t) {
        var sh = aba(t), cols = Core.TABELAS[t];
        var linhas = cache[t].map(function (o) { return cols.map(function (c) { return celula(o[c]); }); });
        var ult = sh.getLastRow();
        if (ult > 1) sh.getRange(2, 1, ult - 1, cols.length).clearContent();
        if (linhas.length) {
          var rg = sh.getRange(2, 1, linhas.length, cols.length);
          rg.setNumberFormat('@');
          rg.setValues(linhas);
        }
      });
    }
  };
}
