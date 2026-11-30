/* Agenda da Equipe 045nafoto — interface */
(function () {
  var DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  var DIAS_LONGOS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var CHAVE_CRED = 'agenda045.cred';

  var hoje0 = new Date();
  var S = {
    cred: null, d: null,
    aba: 'agenda', mes: { a: hoje0.getFullYear(), m: hoje0.getMonth() }, diaSel: API.hoje(),
    filtro: 'todos', passados: false, modalAtual: null
  };
  var $app = document.getElementById('app');
  var $modal = document.getElementById('modal');

  /* ---------------- utilidades ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function dt(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dataLonga(s) { var d = dt(s); return DIAS_LONGOS[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()]; }
  function horario(e) { return e.inicio ? e.inicio + (e.fim ? ' – ' + e.fim : '') : 'Horário a definir'; }
  function iniciais(n) { return String(n).split(/\s+/).filter(Boolean).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase(); }
  function somarMeses(s, n) { var d = dt(s); d.setMonth(d.getMonth() + n); return iso(d); }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  var ICONES = {
    atualizar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></svg>',
    sair: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>'
  };

  function toast(msg, tipo) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.className = 'toast vis ' + (tipo || '');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.className = 'toast'; }, 3200);
  }
  function carregando(on) { document.getElementById('carregando').hidden = !on; }

  function chamar(acao, dados, msgOk) {
    carregando(true);
    return API.chamar(acao, S.cred, dados).then(function (res) {
      S.d = res; carregando(false); render();
      if (msgOk) toast(typeof msgOk === 'function' ? msgOk(res) : msgOk, 'ok');
      return res;
    }, function (e) { carregando(false); toast(e.message, 'erro'); throw e; });
  }

  /* ---------------- login ---------------- */
  function telaLogin() {
    $app.innerHTML =
      '<div class="login"><form class="caixa" id="f-login">' +
      '<img src="icons/logo.png" alt="045nafoto">' +
      '<div class="placa">Agenda da Equipe</div>' +
      '<p class="sub">Entre com seu e-mail e o código de acesso que você recebeu.</p>' +
      '<label class="campo"><span>E-mail</span><input type="email" name="email" autocomplete="email" required></label>' +
      '<label class="campo"><span>Código de acesso</span><input type="password" name="codigo" autocomplete="current-password" required></label>' +
      '<button class="btn cheio">Entrar</button>' +
      (API.demo ? '<div class="dica"><b>Modo demonstração</b><br>Administrador: admin@demo.com · senha <b>admin</b><br>Fotógrafa: ana@demo.com · código <b>111111</b></div>' : '') +
      '</form></div>';
    document.getElementById('f-login').onsubmit = function (ev) {
      ev.preventDefault();
      var f = ev.target;
      var cred = { email: f.email.value.trim().toLowerCase(), codigo: f.codigo.value.trim() };
      carregando(true);
      API.chamar('login', cred).then(function (res) {
        carregando(false);
        S.cred = cred; S.d = res;
        localStorage.setItem(CHAVE_CRED, JSON.stringify(cred));
        S.aba = res.usuario.papel === 'admin' ? 'agenda' : 'meus';
        render();
      }, function (e) { carregando(false); toast(e.message, 'erro'); });
    };
  }
  function sair() {
    localStorage.removeItem(CHAVE_CRED);
    S.cred = null; S.d = null; fecharModal(); telaLogin();
  }

  /* ---------------- estrutura ---------------- */
  function topo() {
    var admin = S.d.usuario.papel === 'admin';
    var h = '<header class="topo"><img class="logo" src="icons/logo.png" alt="045nafoto">' +
      '<div class="titulo-placa"><b>Agenda da Equipe</b><span>045nafoto' + (admin ? ' · admin' : '') + '</span></div>' +
      '<button class="icone" data-acao="atualizar" title="Atualizar">' + ICONES.atualizar + '</button>' +
      '<button class="icone" data-acao="sair" title="Sair">' + ICONES.sair + '</button></header>';
    if (admin) {
      var abas = [['agenda', 'Calendário'], ['proximos', 'Próximos'], ['equipe', 'Equipe']];
      if (S.d.minha) abas.push(['minha', 'Minha agenda']);
      h += '<nav class="abas">' + abas.map(function (a) {
        return '<button data-aba="' + a[0] + '" class="' + (S.aba === a[0] ? 'ativa' : '') + '">' + a[1] + '</button>';
      }).join('') + '</nav>';
    }
    if (API.demo) h += '<div class="demo">Modo demonstração — os dados ficam só neste navegador. <button class="link" data-acao="reset-demo">Restaurar exemplo</button></div>';
    return h;
  }

  function render() {
    if (!S.d) return telaLogin();
    var admin = S.d.usuario.papel === 'admin';
    var corpo;
    if (!admin) corpo = viewFotografo(S.d.eventos);
    else if (S.aba === 'minha' && S.d.minha) corpo = viewFotografo(S.d.minha);
    else if (S.aba === 'equipe') corpo = viewEquipe();
    else if (S.aba === 'proximos') corpo = viewProximos();
    else corpo = viewCalendario();
    $app.innerHTML = topo() + '<main>' + corpo + '</main>' +
      (admin && S.aba !== 'equipe' && S.aba !== 'minha' ? '<button class="fab" data-acao="novo-evento">＋ Novo evento</button>' : '') +
      (admin && S.aba === 'equipe' ? '<button class="fab" data-acao="novo-membro">＋ Fotógrafo</button>' : '');
    if (S.modalAtual) S.modalAtual();
  }

  /* ---------------- admin: calendário ---------------- */
  function eventosPorData() {
    var m = {};
    S.d.eventos.forEach(function (e) { (m[e.data] = m[e.data] || []).push(e); });
    return m;
  }
  function pendentes(e) { return e.escala.filter(function (s) { return s.status === 'inscrito'; }).length; }
  function confirmados(e) { return e.escala.filter(function (s) { return s.status === 'confirmado'; }).length; }

  function viewCalendario() {
    var a = S.mes.a, m = S.mes.m;
    var primeiro = new Date(a, m, 1), qtd = new Date(a, m + 1, 0).getDate();
    var off = primeiro.getDay(), hoje = API.hoje();
    var porData = eventosPorData();
    var celulas = '';
    for (var i = 0; i < off; i++) celulas += '<div class="dia vazio"></div>';
    for (var d = 1; d <= qtd; d++) {
      var ds = iso(new Date(a, m, d));
      var evs = porData[ds] || [];
      var chips = evs.slice(0, 3).map(function (e) {
        return '<span class="chip ' + (e.aberto ? 'aberto' : 'fechado') + (pendentes(e) ? ' pend' : '') + '">' +
          esc((e.inicio ? e.inicio + ' ' : '') + e.nome) + '</span>';
      }).join('');
      if (evs.length > 3) chips += '<span class="mais">+' + (evs.length - 3) + '</span>';
      celulas += '<button class="dia' + (ds === hoje ? ' hoje' : '') + (ds === S.diaSel ? ' sel' : '') + (ds < hoje ? ' passado' : '') +
        '" data-dia="' + ds + '"><span class="num">' + d + '</span>' + chips + '</button>';
    }
    var resto = (7 - ((off + qtd) % 7)) % 7;
    for (i = 0; i < resto; i++) celulas += '<div class="dia vazio"></div>';

    var doDia = porData[S.diaSel] || [];
    return '<div class="mes-nav"><button class="seta" data-mes="-1" aria-label="Mês anterior">‹</button>' +
      '<div class="placa">' + MESES[m] + ' ' + a + '</div>' +
      '<button class="seta" data-mes="1" aria-label="Próximo mês">›</button></div>' +
      '<div class="cal"><div class="cal-cab">' + DIAS.map(function (x) { return '<div>' + x + '</div>'; }).join('') + '</div>' +
      '<div class="cal-grade">' + celulas + '</div></div>' +
      '<div class="legenda"><span><i style="background:var(--azul)"></i>Aberto para inscrição</span>' +
      '<span><i style="background:var(--marinho)"></i>Equipe definida por você</span>' +
      '<span><i style="background:var(--ambar);border-radius:50%"></i>Tem inscrição aguardando</span>' +
      '<button class="link" data-acao="mes-hoje">Ir para hoje</button></div>' +
      '<div class="secao-cab"><h2>' + esc(dataLonga(S.diaSel)) + '</h2>' +
      '<button class="btn peq" data-acao="novo-evento" data-data="' + S.diaSel + '">＋ Neste dia</button></div>' +
      (doDia.length ? '<div class="cartoes">' + doDia.map(cartaoAdmin).join('') + '</div>'
        : '<div class="vazio-msg">Nenhum evento neste dia.</div>');
  }

  function cartaoAdmin(e) {
    var p = pendentes(e), c = confirmados(e);
    return '<button class="cartao ' + (e.aberto ? 'disponivel' : 'fechado') + '" data-evento="' + e.id + '">' +
      '<div class="hora">' + esc(horario(e)) + '</div><h3>' + esc(e.nome) + '</h3>' +
      (e.local ? '<div class="local">📍 ' + esc(e.local) + '</div>' : '') +
      '<div class="selos">' +
      (e.aberto ? '<span class="selo azul">Inscrições abertas</span>' : '<span class="selo marinho">Só escalados</span>') +
      (c ? '<span class="selo verde">✓ ' + plural(c, 'confirmado', 'confirmados') + '</span>' : '<span class="selo cinza">Sem equipe</span>') +
      (p ? '<span class="selo ambar">● ' + plural(p, 'inscrito', 'inscritos') + ' aguardando</span>' : '') +
      (e.serie_id ? '<span class="selo cinza">↻ Recorrente</span>' : '') +
      '</div></button>';
  }

  function agruparPorDia(lista, cartaoFn) {
    var hoje = API.hoje(), grupos = [], atual = null;
    lista.forEach(function (e) {
      if (!atual || atual.data !== e.data) { atual = { data: e.data, itens: [] }; grupos.push(atual); }
      atual.itens.push(e);
    });
    return grupos.map(function (g) {
      var d = dt(g.data);
      return '<div class="grupo-dia"><div class="data-placa' + (g.data === hoje ? ' hoje' : '') + '"><div class="sem">' + DIAS[d.getDay()] +
        '</div><div class="n">' + String(d.getDate()).padStart(2, '0') + '</div><div class="m">' + MESES[d.getMonth()].slice(0, 3) + '</div></div>' +
        '<div class="cartoes">' + g.itens.map(cartaoFn).join('') + '</div></div>';
    }).join('');
  }

  function filtrosHtml(opcoes) {
    return '<div class="filtros">' + opcoes.map(function (o) {
      return '<button data-filtro="' + o[0] + '" class="' + (S.filtro === o[0] ? 'ativo' : '') + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }

  /* ---------------- admin: próximos ---------------- */
  function viewProximos() {
    var hoje = API.hoje();
    var lista = S.d.eventos.filter(function (e) { return e.data >= hoje; });
    var f = { todos: null, pendentes: function (e) { return pendentes(e) > 0; },
      semequipe: function (e) { return confirmados(e) === 0; }, abertos: function (e) { return e.aberto; } }[S.filtro];
    if (f) lista = lista.filter(f);
    if (['todos', 'pendentes', 'semequipe', 'abertos'].indexOf(S.filtro) < 0) S.filtro = 'todos';
    return '<div class="secao-cab" style="margin-top:4px"><h2>Próximos eventos<small>' + plural(lista.length, 'evento', 'eventos') + '</small></h2></div>' +
      filtrosHtml([['todos', 'Todos'], ['pendentes', 'Com inscritos aguardando'], ['semequipe', 'Sem equipe'], ['abertos', 'Abertos']]) +
      (lista.length ? agruparPorDia(lista, cartaoAdmin) : '<div class="vazio-msg">Nada por aqui.</div>');
  }

  /* ---------------- admin: equipe ---------------- */
  function viewEquipe() {
    var hoje = API.hoje();
    var cont = {};
    S.d.eventos.forEach(function (e) {
      if (e.data < hoje) return;
      e.escala.forEach(function (s) { if (s.status === 'confirmado') cont[s.email] = (cont[s.email] || 0) + 1; });
    });
    var ms = S.d.membros;
    var principal = S.d.usuario.principal;
    return '<div class="secao-cab" style="margin-top:4px"><h2>Equipe<small>' + plural(ms.length, 'fotógrafo', 'fotógrafos') + '</small></h2></div>' +
      (ms.length ? ms.map(function (m) {
        var protegido = m.admin && !principal; // só o admin principal mexe em outros admins
        return '<div class="membro' + (m.ativo ? '' : ' inativo') + '"><div class="avatar' + (m.admin ? ' admin' : '') + '">' + esc(iniciais(m.nome)) + '</div>' +
          '<div class="info"><b>' + esc(m.nome) + (m.admin ? ' <span class="selo marinho">Admin</span>' : '') + '</b><small>' + esc(m.email) + '</small>' +
          '<small>' + (m.codigo ? 'Código <span class="codigo">' + esc(m.codigo) + '</span> · ' : '') +
          (m.ativo ? plural(cont[m.email] || 0, 'evento confirmado', 'eventos confirmados') : 'acesso desativado') + '</small></div>' +
          (protegido ? '' : '<div class="botoes"><button class="btn peq sec" data-enviar="' + m.id + '">Enviar acesso</button>' +
          '<button class="btn peq sec" data-membro="' + m.id + '">Editar</button></div>') + '</div>';
      }).join('') : '<div class="vazio-msg">Cadastre os fotógrafos da equipe com nome e e-mail.<br>Cada um recebe um código de acesso.</div>');
  }

  /* ---------------- fotógrafo ---------------- */
  function viewFotografo(todos) {
    var hoje = API.hoje(), u = S.d.usuario;
    var futuros = todos.filter(function (e) { return e.data >= hoje; });
    var n = { confirmado: 0, inscrito: 0, disponivel: 0 };
    futuros.forEach(function (e) { n[e.meu_status]++; });
    if (['todos', 'confirmado', 'inscrito', 'disponivel'].indexOf(S.filtro) < 0) S.filtro = 'todos';

    var lista = S.passados
      ? todos.filter(function (e) { return e.data < hoje && e.meu_status !== 'disponivel'; }).reverse()
      : futuros;
    if (S.filtro !== 'todos') lista = lista.filter(function (e) { return e.meu_status === S.filtro; });

    return '<div class="ola"><h2>Olá, ' + esc(u.nome.split(' ')[0]) + '!</h2>' +
      '<p>Aqui estão os eventos em que você está escalado e os que estão abertos para você se inscrever.</p>' +
      '<div class="contadores"><span><b>' + n.confirmado + '</b>confirmados</span><span><b>' + n.inscrito +
      '</b>aguardando</span><span><b>' + n.disponivel + '</b>disponíveis</span></div></div>' +
      '<div class="legenda" style="margin-top:0"><span><i style="background:var(--verde)"></i>Confirmado</span>' +
      '<span><i style="background:var(--ambar)"></i>Aguardando definição</span>' +
      '<span><i style="background:var(--azul)"></i>Disponível</span></div>' +
      filtrosHtml([['todos', 'Todos'], ['confirmado', 'Confirmados'], ['inscrito', 'Aguardando'], ['disponivel', 'Disponíveis']]) +
      (lista.length ? agruparPorDia(lista, cartaoFotografo)
        : '<div class="vazio-msg">' + (S.passados ? 'Nenhum evento anterior.' : 'Nenhum evento por enquanto. Volte mais tarde!') + '</div>') +
      '<p style="text-align:center"><button class="link" data-acao="passados">' + (S.passados ? '← Voltar aos próximos eventos' : 'Ver eventos anteriores') + '</button></p>';
  }

  function cartaoFotografo(e) {
    var passado = e.data < API.hoje();
    var selo = { confirmado: '<span class="selo verde">✓ Confirmado</span>', inscrito: '<span class="selo ambar">● Inscrito</span>',
      disponivel: '<span class="selo azul">Disponível</span>' }[e.meu_status];
    var acoes = '';
    if (!passado && e.meu_status === 'disponivel') acoes = '<button class="btn peq" data-inscrever="' + e.id + '">Quero participar</button>';
    if (!passado && e.meu_status === 'inscrito') acoes = '<span class="aguardando">Aguardando a definição da equipe.</span><button class="btn peq sec" data-cancelar="' + e.id + '">Cancelar inscrição</button>';
    return '<div class="cartao ' + e.meu_status + '"><div class="topo-cartao"><div class="hora">' + esc(horario(e)) + '</div>' + selo + '</div>' +
      '<h3>' + esc(e.nome) + '</h3>' + (e.local ? '<div class="local">📍 ' + esc(e.local) + '</div>' : '') +
      (e.descricao ? '<div class="desc">' + esc(e.descricao) + '</div>' : '') +
      (e.equipe.length ? '<div class="equipe">Equipe: ' + esc(e.equipe.join(', ')) + '</div>' : '') +
      (acoes ? '<div class="acoes">' + acoes + '</div>' : '') + '</div>';
  }

  /* ---------------- modais ---------------- */
  function abrirModal(html, refazer) {
    $modal.innerHTML = '<div class="janela" role="dialog" aria-modal="true">' + html + '</div>';
    $modal.hidden = false;
    S.modalAtual = refazer || null;
  }
  function fecharModal() { $modal.hidden = true; $modal.innerHTML = ''; S.modalAtual = null; }
  function cab(t, sub) {
    return '<div class="janela-cab"><div><h2>' + esc(t) + '</h2>' + (sub ? '<div class="local" style="margin-top:4px;color:var(--suave)">' + esc(sub) + '</div>' : '') +
      '</div><button class="fechar" data-acao="fechar" aria-label="Fechar">✕</button></div>';
  }

  function escolha(titulo, texto, botoes) {
    return new Promise(function (ok) {
      var anterior = S.modalAtual;
      abrirModal(cab(titulo) + '<p style="margin-top:0">' + esc(texto) + '</p><div class="rodape-janela">' +
        botoes.map(function (b, i) { return '<button class="btn ' + (b.classe || '') + '" data-escolha="' + i + '">' + esc(b.texto) + '</button>'; }).join('') + '</div>');
      $modal.onclick = function (ev) {
        var b = ev.target.closest('[data-escolha]');
        var fechar = ev.target === $modal || ev.target.closest('[data-acao="fechar"]');
        if (!b && !fechar) return;
        ev.stopPropagation();
        $modal.onclick = null;
        var v = b ? botoes[+b.dataset.escolha].valor : null;
        if (anterior) { S.modalAtual = anterior; anterior(); } else fecharModal();
        ok(v);
      };
    });
  }

  function evPorId(id) { return S.d.eventos.filter(function (e) { return e.id === id; })[0]; }

  function detalheEvento(id) {
    var e = evPorId(id);
    if (!e) return fecharModal();
    var membros = S.d.membros.filter(function (m) { return m.ativo || e.escala.some(function (s) { return s.email === m.email; }); });
    var stat = {}; e.escala.forEach(function (s) { stat[s.email] = s.status; });
    var ordem = { inscrito: 0, confirmado: 1 };
    membros.sort(function (a, b) {
      var x = ordem[stat[a.email]], y = ordem[stat[b.email]];
      return (x == null ? 9 : x) - (y == null ? 9 : y) || a.nome.localeCompare(b.nome);
    });
    var escala = membros.map(function (m) {
      var st = stat[m.email] || 'nenhum';
      function b(v, rot) { return '<button data-escala="' + v + '" data-email="' + esc(m.email) + '" class="' + (st === v ? 'on-' + v : '') + '">' + rot + '</button>'; }
      return '<div class="escala-item"><div class="nome">' + esc(m.nome) + (st === 'inscrito' ? '<small>Pediu para participar</small>' : '') + '</div>' +
        '<div class="seg">' + b('nenhum', '—') + b('inscrito', 'Inscrito') + b('confirmado', 'Confirmado') + '</div></div>';
    }).join('');

    abrirModal(cab(e.nome, dataLonga(e.data)) +
      '<div class="det-linha"><div class="rot">Horário</div><div>' + esc(horario(e)) + '</div></div>' +
      (e.local ? '<div class="det-linha"><div class="rot">Local</div><div>' + esc(e.local) + '</div></div>' : '') +
      (e.descricao ? '<div class="det-linha"><div class="rot">Descrição</div><div style="white-space:pre-line">' + esc(e.descricao) + '</div></div>' : '') +
      '<label class="chave" style="margin-top:14px"><input type="checkbox" data-alternar-aberto ' + (e.aberto ? 'checked' : '') + '><span class="trilho"></span>' +
      '<span><b>Aberto para inscrição</b><small>' + (e.aberto ? 'Todos os fotógrafos veem este evento e podem se inscrever.' : 'Só os fotógrafos escalados abaixo veem este evento.') + '</small></span></label>' +
      '<div class="secao-cab" style="margin:14px 0 2px"><h2 style="font-size:19px">Escala</h2><small style="color:var(--suave)">' +
      plural(confirmados(e), 'confirmado', 'confirmados') + '</small></div>' +
      (membros.length ? '<div class="escala-lista">' + escala + '</div>' : '<div class="vazio-msg">Cadastre fotógrafos na aba Equipe.</div>') +
      '<div class="rodape-janela"><button class="btn perigo esq" data-excluir-evento="' + e.id + '">Excluir</button>' +
      '<button class="btn sec" data-editar-evento="' + e.id + '">Editar</button></div>',
      function () { detalheEvento(id); });
    $modal.onclick = null;
    $modal.dataset.evento = id;
  }

  function formEvento(e, dataPadrao) {
    var novo = !e;
    e = e || { nome: '', local: '', data: dataPadrao || S.diaSel || API.hoje(), inicio: '', fim: '', descricao: '', aberto: true };
    var dSem = dt(e.data).getDay();
    abrirModal(cab(novo ? 'Novo evento' : 'Editar evento') +
      '<form id="f-evento" autocomplete="off">' +
      '<label class="campo"><span>Nome do evento</span><input name="nome" required value="' + esc(e.nome) + '" placeholder="Ex.: Passeio de domingo"></label>' +
      '<label class="campo"><span>Local</span><input name="local" value="' + esc(e.local) + '" placeholder="Ex.: Posto Charrua — Cascavel"></label>' +
      '<div class="linha3"><label class="campo"><span>Data</span><input type="date" name="data" required value="' + esc(e.data) + '"></label>' +
      '<label class="campo"><span>Início</span><input type="time" name="inicio" value="' + esc(e.inicio) + '"></label>' +
      '<label class="campo"><span>Fim</span><input type="time" name="fim" value="' + esc(e.fim) + '"></label></div>' +
      '<label class="campo"><span>Breve descrição</span><textarea name="descricao" placeholder="O que cobrir, ponto de encontro, equipamento…">' + esc(e.descricao) + '</textarea></label>' +
      '<label class="chave"><input type="checkbox" name="aberto" ' + (e.aberto ? 'checked' : '') + '><span class="trilho"></span>' +
      '<span><b>Aberto para inscrição</b><small>Ligado: todos os fotógrafos veem e podem se inscrever. Desligado: só quem você escalar vê o evento.</small></span></label>' +
      (novo
        ? '<label class="chave"><input type="checkbox" name="repetir"><span class="trilho"></span><span><b>Repetir toda semana</b><small>Cria cópias iguais nos dias da semana escolhidos.</small></span></label>' +
          '<div class="repeticao" id="rep" hidden><div class="campo" style="margin-bottom:4px"><span>Nos dias</span></div><div class="dias-semana">' +
          DIAS.map(function (d, i) { return '<label><input type="checkbox" name="dia" value="' + i + '" ' + (i === dSem ? 'checked' : '') + '><span>' + d + '</span></label>'; }).join('') +
          '</div><label class="campo"><span>Até</span><input type="date" name="ate" value="' + somarMeses(e.data, 3) + '"></label><div class="previa" id="previa"></div></div>'
        : (e.serie_id ? '<div class="campo"><span>Aplicar alterações em</span></div><div class="radios">' +
          '<label><input type="radio" name="escopo" value="este" checked> Somente neste evento</label>' +
          '<label><input type="radio" name="escopo" value="serie"> Neste e nos próximos da série (exceto a data)</label></div>' : '')) +
      '<div class="rodape-janela"><button type="button" class="btn sec" data-acao="' + (novo ? 'fechar' : 'voltar-detalhe') + '">Cancelar</button>' +
      '<button class="btn">' + (novo ? 'Criar evento' : 'Salvar') + '</button></div></form>');
    $modal.onclick = null;

    var f = document.getElementById('f-evento');
    function previa() {
      if (!novo) return;
      var dias = [].slice.call(f.querySelectorAll('[name=dia]:checked')).map(function (c) { return +c.value; });
      var n = 0;
      if (f.data.value && f.ate.value && f.ate.value >= f.data.value) {
        for (var d = dt(f.data.value); iso(d) <= f.ate.value; d.setDate(d.getDate() + 1)) if (dias.indexOf(d.getDay()) >= 0) n++;
      }
      document.getElementById('previa').textContent = n ? 'Serão criados ' + plural(n, 'evento', 'eventos') + '.' : 'Nenhuma data no período escolhido.';
    }
    if (novo) {
      f.repetir.onchange = function () { document.getElementById('rep').hidden = !f.repetir.checked; previa(); };
      f.oninput = previa;
      var ultimoDia = dSem;
      f.data.addEventListener('change', function () {
        if (!f.data.value) return;
        var nd = dt(f.data.value).getDay();
        var marcados = f.querySelectorAll('[name=dia]:checked');
        if (marcados.length === 1 && +marcados[0].value === ultimoDia) {
          marcados[0].checked = false; f.querySelector('[name=dia][value="' + nd + '"]').checked = true;
        }
        ultimoDia = nd; previa();
      });
    }
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var evento = { id: e.id, nome: f.nome.value, local: f.local.value, data: f.data.value, inicio: f.inicio.value,
        fim: f.fim.value, descricao: f.descricao.value, aberto: f.aberto.checked };
      var dados = { evento: evento };
      if (novo && f.repetir.checked) {
        dados.repeticao = { dias: [].slice.call(f.querySelectorAll('[name=dia]:checked')).map(function (c) { return +c.value; }), ate: f.ate.value };
        if (!dados.repeticao.dias.length) return toast('Escolha ao menos um dia da semana.', 'erro');
      }
      if (!novo && f.escopo) dados.escopo = f.querySelector('[name=escopo]:checked').value;
      chamar('salvarEvento', dados, function (r) { return r.criados > 1 ? r.criados + ' eventos criados.' : 'Evento salvo.'; }).then(function () {
        S.diaSel = evento.data; var d = dt(evento.data); S.mes = { a: d.getFullYear(), m: d.getMonth() };
        if (novo) { fecharModal(); render(); } else { detalheEvento(e.id); }
      });
    };
  }

  function formMembro(m) {
    var novo = !m;
    m = m || { nome: '', email: '', ativo: true };
    abrirModal(cab(novo ? 'Novo fotógrafo' : 'Editar fotógrafo') +
      '<form id="f-membro" autocomplete="off">' +
      '<label class="campo"><span>Nome</span><input name="nome" required value="' + esc(m.nome) + '"></label>' +
      '<label class="campo"><span>E-mail</span><input type="email" name="email" required value="' + esc(m.email) + '"></label>' +
      '<label class="chave"><input type="checkbox" name="ativo" ' + (m.ativo ? 'checked' : '') + '><span class="trilho"></span>' +
      '<span><b>Acesso ativo</b><small>Desligue para bloquear o login sem apagar o histórico.</small></span></label>' +
      (S.d.usuario.principal ? '<label class="chave"><input type="checkbox" name="admin" ' + (m.admin ? 'checked' : '') + '><span class="trilho"></span>' +
        '<span><b>Acesso de administrador</b><small>Entra com o mesmo e-mail e código, mas vê todos os eventos e pode criar, editar, escalar e cadastrar fotógrafos. Só você pode dar ou tirar este acesso.</small></span></label>' : '') +
      (novo ? '<div class="aviso-caixa">Um código de acesso de 6 dígitos será gerado automaticamente. Depois é só tocar em “Enviar acesso”.</div>'
        : '<label class="chave"><input type="checkbox" name="novoCodigo"><span class="trilho"></span><span><b>Gerar novo código</b><small>O código atual (' + esc(m.codigo) + ') deixa de funcionar.</small></span></label>') +
      '<div class="rodape-janela">' + (novo ? '' : '<button type="button" class="btn perigo esq" data-excluir-membro="' + m.id + '">Excluir</button>') +
      '<button type="button" class="btn sec" data-acao="fechar">Cancelar</button><button class="btn">Salvar</button></div></form>');
    $modal.onclick = null;
    var f = document.getElementById('f-membro');
    f.onsubmit = function (ev) {
      ev.preventDefault();
      chamar('salvarMembro', { id: m.id, nome: f.nome.value, email: f.email.value, ativo: f.ativo.checked,
        admin: f.admin ? f.admin.checked : !!m.admin,
        novoCodigo: f.novoCodigo ? f.novoCodigo.checked : false }, 'Fotógrafo salvo.').then(fecharModal);
    };
  }

  function enviarAcesso(m) {
    var link = location.origin + location.pathname;
    var texto = 'Olá, ' + m.nome.split(' ')[0] + '! Este é o seu acesso à Agenda da Equipe 045nafoto 📸\n\n' +
      link + '\nE-mail: ' + m.email + '\nCódigo: ' + m.codigo + '\n\nDica: adicione à tela inicial do celular para abrir como aplicativo.';
    abrirModal(cab('Enviar acesso', m.nome) +
      '<div class="aviso-caixa" style="white-space:pre-line;color:var(--marinho)">' + esc(texto) + '</div>' +
      '<div class="rodape-janela"><button class="btn sec" data-copiar>Copiar</button>' +
      (navigator.share ? '<button class="btn sec" data-compartilhar>Compartilhar</button>' : '') +
      '<a class="btn verde" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(texto) + '">WhatsApp</a></div>');
    $modal.onclick = null;
    $modal.querySelector('[data-copiar]').onclick = function () {
      navigator.clipboard.writeText(texto).then(function () { toast('Mensagem copiada.', 'ok'); });
    };
    var sh = $modal.querySelector('[data-compartilhar]');
    if (sh) sh.onclick = function () { navigator.share({ text: texto }).catch(function () {}); };
  }

  /* ---------------- eventos de clique ---------------- */
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest('button, [data-alternar-aberto]');
    if (ev.target === $modal && !$modal.onclick) { fecharModal(); return; }
    if (!t) return;
    var ds = t.dataset;

    if (ds.acao === 'sair') return sair();
    if (ds.acao === 'atualizar') return chamar('dados', {}, 'Atualizado.');
    if (ds.acao === 'fechar' && !$modal.onclick) return fecharModal();
    if (ds.acao === 'voltar-detalhe') return detalheEvento($modal.dataset.evento);
    if (ds.acao === 'reset-demo') { API.resetDemo(); return chamar('dados', {}, 'Exemplo restaurado.'); }
    if (ds.acao === 'novo-evento') return formEvento(null, ds.data);
    if (ds.acao === 'novo-membro') return formMembro(null);
    if (ds.acao === 'mes-hoje') { S.mes = { a: hoje0.getFullYear(), m: hoje0.getMonth() }; S.diaSel = API.hoje(); return render(); }
    if (ds.acao === 'passados') { S.passados = !S.passados; window.scrollTo(0, 0); return render(); }
    if (ds.aba) { S.aba = ds.aba; S.filtro = 'todos'; window.scrollTo(0, 0); return render(); }
    if (ds.filtro) { S.filtro = ds.filtro; return render(); }
    if (ds.mes) {
      var m = S.mes.m + (+ds.mes), a = S.mes.a;
      if (m < 0) { m = 11; a--; } if (m > 11) { m = 0; a++; }
      S.mes = { a: a, m: m };
      S.diaSel = iso(new Date(a, m, 1));
      if (a === hoje0.getFullYear() && m === hoje0.getMonth()) S.diaSel = API.hoje();
      return render();
    }
    if (ds.dia) {
      S.diaSel = ds.dia; render();
      var alvo = document.querySelector('.secao-cab');
      if (alvo && window.innerWidth < 640) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (ds.evento) return detalheEvento(ds.evento);
    if (ds.editarEvento) return formEvento(evPorId(ds.editarEvento));
    if (ds.excluirEvento) {
      var e = evPorId(ds.excluirEvento);
      var botoes = e.serie_id
        ? [{ texto: 'Cancelar', classe: 'sec', valor: null }, { texto: 'Só este', classe: 'perigo', valor: 'este' }, { texto: 'Este e os próximos', classe: 'perigo', valor: 'serie' }]
        : [{ texto: 'Cancelar', classe: 'sec', valor: null }, { texto: 'Excluir', classe: 'perigo', valor: 'este' }];
      escolha('Excluir evento?', e.serie_id ? 'Este evento faz parte de uma série recorrente.' : 'O evento e a escala dele serão apagados.', botoes)
        .then(function (v) { if (v) chamar('excluirEvento', { id: e.id, escopo: v }, 'Evento excluído.').then(fecharModal); });
      return;
    }
    if (ds.escala) {
      var st = ds.escala === 'nenhum' ? '' : ds.escala;
      return chamar('definirEscala', { evento_id: $modal.dataset.evento, email: ds.email, status: st });
    }
    if (t.hasAttribute('data-alternar-aberto')) {
      ev.preventDefault();
      var x = evPorId($modal.dataset.evento);
      return chamar('salvarEvento', { evento: Object.assign({}, x, { aberto: !x.aberto }), escopo: 'este' },
        !x.aberto ? 'Inscrições abertas.' : 'Inscrições fechadas.');
    }
    if (ds.membro) return formMembro(S.d.membros.filter(function (m) { return m.id === ds.membro; })[0]);
    if (ds.enviar) return enviarAcesso(S.d.membros.filter(function (m) { return m.id === ds.enviar; })[0]);
    if (ds.excluirMembro) {
      var mm = S.d.membros.filter(function (m) { return m.id === ds.excluirMembro; })[0];
      escolha('Excluir ' + mm.nome + '?', 'Ele sai de todas as escalas. Se quiser só bloquear o acesso, desligue “Acesso ativo”.',
        [{ texto: 'Cancelar', classe: 'sec', valor: false }, { texto: 'Excluir', classe: 'perigo', valor: true }])
        .then(function (v) { if (v) chamar('excluirMembro', { id: mm.id }, 'Fotógrafo excluído.').then(fecharModal); });
      return;
    }
    if (ds.inscrever) return chamar('inscrever', { evento_id: ds.inscrever }, 'Inscrição enviada! Aguarde a confirmação.');
    if (ds.cancelar) {
      escolha('Cancelar inscrição?', 'Você deixa de concorrer a este evento.', [{ texto: 'Voltar', classe: 'sec', valor: false }, { texto: 'Cancelar inscrição', classe: 'perigo', valor: true }])
        .then(function (v) { if (v) chamar('cancelar', { evento_id: ds.cancelar }, 'Inscrição cancelada.'); });
    }
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !$modal.hidden && !$modal.onclick) fecharModal(); });

  /* ---------------- início ---------------- */
  try { S.cred = JSON.parse(localStorage.getItem(CHAVE_CRED)); } catch (e) {}
  if (S.cred) {
    carregando(true);
    API.chamar('dados', S.cred).then(function (res) {
      carregando(false); S.d = res; S.aba = res.usuario.papel === 'admin' ? 'agenda' : 'meus'; render();
    }, function (e) {
      carregando(false);
      if (/inválido|desativado/.test(e.message)) { localStorage.removeItem(CHAVE_CRED); S.cred = null; }
      telaLogin(); toast(e.message, 'erro');
    });
  } else telaLogin();
})();
