/* Comunicação com a planilha (ou com o banco de demonstração local). */
var API = (function () {
  var DEMO = !CONFIG.API_URL;
  var DEMO_CTX = { adminEmail: 'admin@demo.com', adminSenha: 'admin', adminNome: 'Administrador (demo)' };
  var CHAVE_DEMO = 'agenda045.demo.v1';

  function hojeLocal() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* ---- banco de demonstração em localStorage ---- */
  function semente() {
    function dia(n) { var d = new Date(); d.setDate(d.getDate() + n); return fmt(d); }
    function fmt(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    var agora = new Date().toISOString();
    var membros = [
      { id: 'm1', nome: 'Ana Souza', email: 'ana@demo.com', codigo: '111111', ativo: 'TRUE', criado_em: agora },
      { id: 'm2', nome: 'Bruno Lima', email: 'bruno@demo.com', codigo: '222222', ativo: 'TRUE', criado_em: agora },
      { id: 'm3', nome: 'Carla Mendes', email: 'carla@demo.com', codigo: '333333', ativo: 'TRUE', criado_em: agora }
    ];
    var eventos = [], escalas = [];
    // domingos recorrentes
    var d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    for (var i = 0; i < 10; i++) {
      eventos.push({ id: 'dom' + i, serie_id: 'serie-dom', nome: 'Passeio de domingo', local: 'Posto Charrua — Cascavel', data: fmt(d),
        inicio: '07:30', fim: '12:00', descricao: 'Saída do grupo às 8h. Cobrir chegada, saída e paradas.', aberto: 'TRUE', criado_em: agora });
      d.setDate(d.getDate() + 7);
    }
    eventos.push({ id: 'e1', serie_id: '', nome: 'Encontro de Motos Itaipu', local: 'Foz do Iguaçu', data: dia(5), inicio: '09:00', fim: '18:00',
      descricao: 'Evento grande — 3 fotógrafos.', aberto: 'FALSE', criado_em: agora });
    eventos.push({ id: 'e2', serie_id: '', nome: 'Track day', local: 'Autódromo de Cascavel', data: dia(9), inicio: '08:00', fim: '17:00',
      descricao: 'Fotos de pista, levar tele.', aberto: 'TRUE', criado_em: agora });
    eventos.push({ id: 'e3', serie_id: '', nome: 'Ensaio casal — Moto clube', local: 'Lago Municipal', data: dia(2), inicio: '17:00', fim: '18:30',
      descricao: 'Pôr do sol.', aberto: 'FALSE', criado_em: agora });
    escalas.push({ id: 's1', evento_id: 'e1', email: 'ana@demo.com', status: 'confirmado', atualizado_em: agora });
    escalas.push({ id: 's2', evento_id: 'e1', email: 'bruno@demo.com', status: 'confirmado', atualizado_em: agora });
    escalas.push({ id: 's3', evento_id: 'dom0', email: 'ana@demo.com', status: 'confirmado', atualizado_em: agora });
    escalas.push({ id: 's4', evento_id: 'e2', email: 'ana@demo.com', status: 'inscrito', atualizado_em: agora });
    escalas.push({ id: 's5', evento_id: 'e2', email: 'carla@demo.com', status: 'inscrito', atualizado_em: agora });
    escalas.push({ id: 's6', evento_id: 'e3', email: 'carla@demo.com', status: 'confirmado', atualizado_em: agora });
    return { membros: membros, eventos: eventos, escalas: escalas };
  }

  function bancoDemo() {
    var dados;
    try { dados = JSON.parse(localStorage.getItem(CHAVE_DEMO)); } catch (e) {}
    if (!dados) { dados = semente(); localStorage.setItem(CHAVE_DEMO, JSON.stringify(dados)); }
    return {
      all: function (t) { return dados[t]; },
      set: function (t, arr) { dados[t] = arr; },
      save: function () {},
      flush: function () { localStorage.setItem(CHAVE_DEMO, JSON.stringify(dados)); }
    };
  }

  function chamar(acao, credenciais, dados) {
    if (DEMO) {
      return new Promise(function (ok, erro) {
        setTimeout(function () {
          try {
            var db = bancoDemo();
            var ctx = Object.assign({ hoje: hojeLocal() }, DEMO_CTX);
            var res = Core.handle(db, ctx, acao, credenciais, dados);
            db.flush();
            ok(JSON.parse(JSON.stringify(res)));
          } catch (e) { erro(new Error(e.publico ? e.message : 'Erro: ' + e.message)); }
        }, 180);
      });
    }
    return fetch(CONFIG.API_URL, {
      method: 'POST',
      // text/plain evita a verificação CORS extra que o Apps Script não suporta
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ acao: acao, credenciais: credenciais, dados: dados || {} })
    }).then(function (r) {
      if (!r.ok) throw new Error('Falha de conexão (' + r.status + ').');
      return r.json();
    }, function () {
      throw new Error('Sem conexão com a planilha. Verifique a internet.');
    }).then(function (j) {
      if (!j.ok) throw new Error(j.erro || 'Erro desconhecido.');
      return j.dados;
    });
  }

  return {
    demo: DEMO,
    chamar: chamar,
    hoje: hojeLocal,
    resetDemo: function () { localStorage.removeItem(CHAVE_DEMO); }
  };
})();
