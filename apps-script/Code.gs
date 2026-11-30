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

/* =========================================================================
 * Agenda da Equipe 045nafoto — regras do sistema (núcleo compartilhado)
 * Este mesmo arquivo roda no navegador (modo demonstração) e no Google Apps
 * Script (dentro de Code.gs). Não usa nada específico de nenhum dos dois.
 * ========================================================================= */
var Core = (function () {
  var TABELAS = {
    membros: ['id', 'nome', 'email', 'codigo', 'ativo', 'criado_em', 'admin'],
    eventos: ['id', 'serie_id', 'nome', 'local', 'data', 'inicio', 'fim', 'descricao', 'aberto', 'criado_em'],
    escalas: ['id', 'evento_id', 'email', 'status', 'atualizado_em']
  };
  var STATUS = ['inscrito', 'confirmado'];

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function norm(e) { return String(e == null ? '' : e).trim().toLowerCase(); }
  function txt(v) { return String(v == null ? '' : v).trim(); }
  function bool(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
  function falha(msg) { var e = new Error(msg); e.publico = true; throw e; }
  function novoCodigo() { return String(100000 + Math.floor(Math.random() * 900000)); }

  function dataValida(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function horaValida(s) { return s === '' || /^\d{2}:\d{2}$/.test(s); }
  function parseData(s) { var p = s.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
  function fmtData(d) { return d.toISOString().slice(0, 10); }

  /* ---------- autenticação ---------- */
  function autenticar(db, ctx, cred) {
    var email = norm(cred && cred.email);
    var codigo = txt(cred && cred.codigo);
    if (!email || !codigo) falha('Informe seu e-mail e o código de acesso.');
    var m = db.all('membros').filter(function (x) { return norm(x.email) === email; })[0];
    var membroAtivo = !!(m && bool(m.ativo));
    // Administrador principal (definido no Apps Script)
    if (email === norm(ctx.adminEmail) && codigo === txt(ctx.adminSenha)) {
      return { papel: 'admin', principal: true, membro: membroAtivo, email: email, nome: ctx.adminNome || 'Administrador' };
    }
    if (!m || txt(m.codigo) !== codigo) falha('E-mail ou código inválido.');
    if (!membroAtivo) falha('Seu acesso está desativado. Fale com o administrador.');
    // Fotógrafo com acesso de administrador delegado
    if (bool(m.admin)) return { papel: 'admin', principal: false, membro: true, email: email, nome: m.nome };
    return { papel: 'membro', membro: true, email: email, nome: m.nome };
  }
  function soAdmin(u) { if (u.papel !== 'admin') falha('Apenas o administrador pode fazer isso.'); }
  function soMembro(u) { if (!u.membro) falha('Ação disponível apenas para fotógrafos cadastrados na equipe.'); }
  function soPrincipal(u) { if (!u.principal) falha('Só o administrador principal pode mexer em acessos de administrador.'); }

  function ordenarEventos(a, b) {
    return (a.data + (a.inicio || '')).localeCompare(b.data + (b.inicio || ''));
  }
  function limparEvento(e) {
    return {
      id: e.id, serie_id: e.serie_id || '', nome: e.nome, local: e.local || '',
      data: e.data, inicio: e.inicio || '', fim: e.fim || '', descricao: e.descricao || '',
      aberto: bool(e.aberto)
    };
  }

  /* ---------- montagem dos dados da tela ---------- */
  function dados(db, u) {
    var membros = db.all('membros');
    var nomePorEmail = {};
    membros.forEach(function (m) { nomePorEmail[norm(m.email)] = m.nome; });
    var escalasPorEvento = {};
    db.all('escalas').forEach(function (s) {
      (escalasPorEvento[s.evento_id] = escalasPorEvento[s.evento_id] || []).push(s);
    });
    var eventos = db.all('eventos').slice().sort(ordenarEventos);

    // Fotógrafo: vê o que está aberto para inscrição OU onde já está na escala.
    function agendaDoFotografo(email) {
      var lista = [];
      eventos.forEach(function (e) {
        var esc = escalasPorEvento[e.id] || [];
        var minha = esc.filter(function (s) { return norm(s.email) === email; })[0];
        if (!minha && !bool(e.aberto)) return;
        var ev = limparEvento(e);
        ev.meu_status = minha ? minha.status : 'disponivel';
        ev.equipe = esc.filter(function (s) { return s.status === 'confirmado'; })
          .map(function (s) { return nomePorEmail[norm(s.email)] || s.email; });
        delete ev.aberto;
        lista.push(ev);
      });
      return lista;
    }

    if (u.papel === 'admin') {
      return {
        usuario: u,
        minha: u.membro ? agendaDoFotografo(u.email) : null,
        membros: membros.map(function (m) {
          return { id: m.id, nome: m.nome, email: norm(m.email),
            // código de outros admins fica oculto para admins delegados
            codigo: (bool(m.admin) && !u.principal) ? '' : txt(m.codigo),
            ativo: bool(m.ativo), admin: bool(m.admin) };
        }).sort(function (a, b) { return a.nome.localeCompare(b.nome); }),
        eventos: eventos.map(function (e) {
          var ev = limparEvento(e);
          ev.escala = (escalasPorEvento[e.id] || []).map(function (s) {
            return { email: norm(s.email), nome: nomePorEmail[norm(s.email)] || s.email, status: s.status };
          });
          return ev;
        })
      };
    }

    return { usuario: u, eventos: agendaDoFotografo(u.email) };
  }

  /* ---------- ações ---------- */
  var acoes = {
    login: function (db, u) { return dados(db, u); },
    dados: function (db, u) { return dados(db, u); },

    salvarMembro: function (db, u, p) {
      soAdmin(u);
      var nome = txt(p.nome), email = norm(p.email);
      if (!nome) falha('Informe o nome.');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) falha('E-mail inválido.');
      var membros = db.all('membros');
      var dup = membros.filter(function (m) { return norm(m.email) === email && m.id !== p.id; })[0];
      if (dup) falha('Já existe um membro com esse e-mail.');
      var querAdmin = p.admin === true;
      if (p.id) {
        var m = membros.filter(function (x) { return x.id === p.id; })[0];
        if (!m) falha('Membro não encontrado.');
        if (bool(m.admin) || querAdmin) soPrincipal(u);
        var emailAntigo = norm(m.email);
        m.nome = nome; m.email = email; m.ativo = p.ativo === false ? 'FALSE' : 'TRUE';
        m.admin = querAdmin ? 'TRUE' : 'FALSE';
        if (p.novoCodigo) m.codigo = novoCodigo();
        if (emailAntigo !== email) {
          db.all('escalas').forEach(function (s) { if (norm(s.email) === emailAntigo) s.email = email; });
          db.save('escalas');
        }
      } else {
        if (querAdmin) soPrincipal(u);
        membros.push({ id: uid(), nome: nome, email: email, codigo: novoCodigo(),
          ativo: p.ativo === false ? 'FALSE' : 'TRUE', criado_em: new Date().toISOString(), admin: querAdmin ? 'TRUE' : 'FALSE' });
      }
      db.save('membros');
      return dados(db, u);
    },

    excluirMembro: function (db, u, p) {
      soAdmin(u);
      var m = db.all('membros').filter(function (x) { return x.id === p.id; })[0];
      if (!m) falha('Membro não encontrado.');
      if (bool(m.admin)) soPrincipal(u);
      db.set('membros', db.all('membros').filter(function (x) { return x.id !== p.id; }));
      db.set('escalas', db.all('escalas').filter(function (s) { return norm(s.email) !== norm(m.email); }));
      return dados(db, u);
    },

    salvarEvento: function (db, u, p) {
      soAdmin(u);
      var e = p.evento || {};
      var campos = {
        nome: txt(e.nome), local: txt(e.local), data: txt(e.data),
        inicio: txt(e.inicio), fim: txt(e.fim), descricao: txt(e.descricao),
        aberto: e.aberto ? 'TRUE' : 'FALSE'
      };
      if (!campos.nome) falha('Informe o nome do evento.');
      if (!dataValida(campos.data)) falha('Informe a data do evento.');
      if (!horaValida(campos.inicio) || !horaValida(campos.fim)) falha('Horário inválido.');
      var eventos = db.all('eventos');
      var agora = new Date().toISOString();

      if (e.id) {
        var atual = eventos.filter(function (x) { return x.id === e.id; })[0];
        if (!atual) falha('Evento não encontrado.');
        var dataOriginal = atual.data;
        if (p.escopo === 'serie' && atual.serie_id) {
          eventos.forEach(function (x) {
            if (x.serie_id === atual.serie_id && x.data >= dataOriginal && x.id !== atual.id) {
              ['nome', 'local', 'inicio', 'fim', 'descricao', 'aberto'].forEach(function (k) { x[k] = campos[k]; });
            }
          });
        }
        Object.keys(campos).forEach(function (k) { atual[k] = campos[k]; });
        db.save('eventos');
        return dados(db, u);
      }

      var datas = [campos.data];
      var r = p.repeticao;
      if (r && r.dias && r.dias.length) {
        if (!dataValida(txt(r.ate))) falha('Informe até quando o evento se repete.');
        var ini = parseData(campos.data), fim = parseData(r.ate);
        if (fim < ini) falha('A data final da repetição é antes do primeiro evento.');
        if ((fim - ini) / 86400000 > 731) falha('A repetição pode ir no máximo 2 anos à frente.');
        datas = [];
        for (var d = new Date(ini); d <= fim; d.setUTCDate(d.getUTCDate() + 1)) {
          if (r.dias.indexOf(d.getUTCDay()) >= 0) datas.push(fmtData(d));
        }
        if (!datas.length) falha('Nenhuma data cai nos dias da semana escolhidos.');
      }
      var serie = datas.length > 1 ? uid() : '';
      datas.forEach(function (dt) {
        var novo = { id: uid(), serie_id: serie, criado_em: agora };
        Object.keys(campos).forEach(function (k) { novo[k] = campos[k]; });
        novo.data = dt;
        eventos.push(novo);
      });
      db.save('eventos');
      var res = dados(db, u);
      res.criados = datas.length;
      return res;
    },

    excluirEvento: function (db, u, p) {
      soAdmin(u);
      var alvo = db.all('eventos').filter(function (x) { return x.id === p.id; })[0];
      if (!alvo) falha('Evento não encontrado.');
      var apagar = {};
      db.all('eventos').forEach(function (x) {
        if (x.id === alvo.id || (p.escopo === 'serie' && alvo.serie_id && x.serie_id === alvo.serie_id && x.data >= alvo.data)) {
          apagar[x.id] = true;
        }
      });
      db.set('eventos', db.all('eventos').filter(function (x) { return !apagar[x.id]; }));
      db.set('escalas', db.all('escalas').filter(function (s) { return !apagar[s.evento_id]; }));
      return dados(db, u);
    },

    definirEscala: function (db, u, p) {
      soAdmin(u);
      var email = norm(p.email);
      if (!db.all('eventos').some(function (x) { return x.id === p.evento_id; })) falha('Evento não encontrado.');
      if (p.status && STATUS.indexOf(p.status) < 0) falha('Situação inválida.');
      var escalas = db.all('escalas').filter(function (s) {
        return !(s.evento_id === p.evento_id && norm(s.email) === email);
      });
      if (p.status) {
        escalas.push({ id: uid(), evento_id: p.evento_id, email: email, status: p.status, atualizado_em: new Date().toISOString() });
      }
      db.set('escalas', escalas);
      return dados(db, u);
    },

    inscrever: function (db, u, p, ctx) {
      soMembro(u);
      var ev = db.all('eventos').filter(function (x) { return x.id === p.evento_id; })[0];
      if (!ev || !bool(ev.aberto)) falha('Este evento não está aberto para inscrição.');
      if (ev.data < ctx.hoje) falha('Este evento já passou.');
      var ja = db.all('escalas').some(function (s) { return s.evento_id === ev.id && norm(s.email) === u.email; });
      if (!ja) {
        db.all('escalas').push({ id: uid(), evento_id: ev.id, email: u.email, status: 'inscrito', atualizado_em: new Date().toISOString() });
        db.save('escalas');
      }
      return dados(db, u);
    },

    cancelar: function (db, u, p) {
      soMembro(u);
      var minha = db.all('escalas').filter(function (s) { return s.evento_id === p.evento_id && norm(s.email) === u.email; })[0];
      if (!minha) return dados(db, u);
      if (minha.status === 'confirmado') falha('Você já está confirmado. Para sair, fale com o administrador.');
      db.set('escalas', db.all('escalas').filter(function (s) { return s !== minha; }));
      return dados(db, u);
    }
  };

  /**
   * db: { all(tabela) -> array, set(tabela, array), save(tabela) }
   * ctx: { adminEmail, adminSenha, adminNome, hoje: 'AAAA-MM-DD' }
   */
  function handle(db, ctx, acao, credenciais, payload) {
    var fn = acoes[acao];
    if (!fn) falha('Ação desconhecida.');
    var u = autenticar(db, ctx, credenciais);
    return fn(db, u, payload || {}, ctx);
  }

  return { TABELAS: TABELAS, handle: handle, uid: uid };
})();
