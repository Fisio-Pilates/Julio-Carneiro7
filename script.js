const SUPABASE_URL = "https://ainrqzyoohdrfzlkhftr.supabase.co";
const SUPABASE_KEY = "sb_publishable_ymwM9aStc6Iuq_s-0-r-7A_h7aq6TuP";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const loginScreen = document.getElementById("loginScreen");
const app = document.getElementById("app");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const logoutButton = document.getElementById("logoutButton");

const EMAIL_ADMIN = "julliussouza@gmail.com";

let pacientes = [];
let alunos = [];
let agendamentos = [];
let lancamentos = [];
let presencas = [];
let colaboradores = [];
let prontuariosSalvos = [];

let tipoAtual = "";
let agendamentoEditandoId = null;
let pacienteEditandoId = null;

let prontuarioAtual = null;
let evolucoesAtuais = [];
let evolucaoEditandoId = null;
let relatorioAtual = null;

let usuarioAtual = null;
let isAdmin = false;
let perfilCarregado = false;

// ==========================================
// LOGIN E PERFIL
// ==========================================

loginForm.addEventListener("submit", async function(event) {
  event.preventDefault();
  loginMessage.textContent = "Verificando acesso...";

  const { error } = await db.auth.signInWithPassword({
    email: document.getElementById("loginEmail").value.trim(),
    password: document.getElementById("loginPassword").value
  });

  if (error) {
    loginMessage.textContent = "E-mail ou senha incorretos.";
    console.error(error);
    return;
  }

  loginMessage.textContent = "";
  await iniciarSistema();
});

logoutButton.addEventListener("click", async function() {
  await db.auth.signOut();
  mostrarLogin();
});

function mostrarLogin() {
  loginScreen.hidden = false;
  app.hidden = true;
  usuarioAtual = null;
  isAdmin = false;
  perfilCarregado = false;
}

async function iniciarSistema() {
  const { data, error } = await db.auth.getUser();

  if (error || !data.user) {
    mostrarLogin();
    return;
  }

  usuarioAtual = data.user;

  const perfilOk = await carregarPerfilUsuario();

  if (!perfilOk) {
    await db.auth.signOut();
    mostrarLogin();
    return;
  }

  aplicarPermissoesInterface();
  loginScreen.hidden = true;
  app.hidden = false;

  await carregarTudo();
}

async function carregarPerfilUsuario() {
  if (!usuarioAtual) return false;

  const email = String(usuarioAtual.email || "").toLowerCase();

  if (email === EMAIL_ADMIN.toLowerCase()) {
    isAdmin = true;
    perfilCarregado = true;
    return true;
  }

  isAdmin = false;

  const { data, error } = await db
    .from("colaboradores")
    .select("id, user_id, nome, email, ativo")
    .eq("user_id", usuarioAtual.id)
    .eq("ativo", true)
    .maybeSingle();

  if (error) {
    console.error("Erro ao consultar perfil do colaborador:", error);
    loginMessage.textContent =
      "Não foi possível verificar sua autorização. Entre em contato com o administrador.";
    return false;
  }

  if (!data) {
    loginMessage.textContent =
      "Seu acesso não está autorizado ou foi desativado. Entre em contato com Julio.";
    return false;
  }

  usuarioAtual.perfil = data;
  perfilCarregado = true;
  return true;
}

function aplicarPermissoesInterface() {
  const navFinanceiro = document.getElementById("navFinanceiro");
  const navColaboradores = document.getElementById("navColaboradores");
  const dashboardFinanceCard = document.getElementById("dashboardFinanceCard");
  const quickFinanceButton = document.getElementById("quickFinanceButton");
  const relatorioFinanceiroPanel = document.getElementById("relatorioFinanceiroPanel");

  if (navFinanceiro) navFinanceiro.hidden = !isAdmin;
  if (navColaboradores) navColaboradores.hidden = !isAdmin;
  if (dashboardFinanceCard) dashboardFinanceCard.hidden = !isAdmin;
  if (quickFinanceButton) quickFinanceButton.hidden = !isAdmin;
  if (relatorioFinanceiroPanel) relatorioFinanceiroPanel.hidden = !isAdmin;

  const nome = isAdmin
    ? "JULIO CARNEIRO"
    : (usuarioAtual?.perfil?.nome || "Colaborador");

  const helloTitle = document.getElementById("helloTitle");
  const helloSubtitle = document.getElementById("helloSubtitle");
  const userName = document.getElementById("userName");
  const userRole = document.getElementById("userRole");
  const userInitials = document.getElementById("userInitials");

  if (helloTitle) helloTitle.textContent = "Olá, " + nome + "!";

  if (helloSubtitle) {
    helloSubtitle.textContent = isAdmin
      ? "Bem-vindo ao seu sistema de gestão."
      : "Bem-vindo ao sistema de gestão.";
  }

  if (userName) userName.textContent = nome;
  if (userRole) userRole.textContent = isAdmin ? "Administrador" : "Colaborador";

  if (userInitials) {
    userInitials.textContent = nome
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map(parte => parte[0])
      .join("")
      .toUpperCase();
  }
}

async function verificarLogin() {
  const { data, error } = await db.auth.getSession();

  if (error || !data.session) {
    mostrarLogin();
    return;
  }

  await iniciarSistema();
}

db.auth.onAuthStateChange(function(event, session) {
  if (event === "SIGNED_OUT" || !session) {
    mostrarLogin();
  }
});

// ==========================================
// NAVEGAÇÃO
// ==========================================

document.querySelectorAll(".nav button[data-page]").forEach(function(botao) {
  botao.addEventListener("click", async function() {
    const paginaNome = botao.dataset.page;

    if (!perfilCarregado) return;

    if (paginaNome === "financeiro" && !isAdmin) {
      alert("Você não tem permissão para acessar o Financeiro.");
      return;
    }

    if (paginaNome === "colaboradores" && !isAdmin) {
      alert("Somente o administrador pode acessar os colaboradores.");
      return;
    }

    document.querySelectorAll(".nav button").forEach(item => {
      item.classList.remove("active");
    });

    document.querySelectorAll(".page").forEach(item => {
      item.classList.remove("active");
    });

    botao.classList.add("active");

    const pagina = document.getElementById(paginaNome);
    if (pagina) pagina.classList.add("active");

    if (paginaNome === "prontuario") carregarProntuarioPacientes();
    if (paginaNome === "relatorios") gerarRelatorios();

    if (paginaNome === "colaboradores" && isAdmin) {
      await carregarColaboradores();
    }

    if (paginaNome === "comunicacao") {
      renderizarContatosWhatsApp();
    }

    if (paginaNome === "financeiro" && isAdmin) {
      renderizarFinanceiro();
      atualizarListaClientesExtrato();
    }
  });
});

// ==========================================
// CARREGAR DADOS
// ==========================================

async function carregarTudo() {
  if (!perfilCarregado) return;

  const tarefas = [
    carregarPacientes(),
    carregarAlunos(),
    carregarAgendamentos(),
    carregarPresencas()
  ];

  if (isAdmin) {
    tarefas.push(carregarFinanceiro());
  } else {
    lancamentos = [];
  }

  await Promise.all(tarefas);

  await carregarListaProntuarios();

  carregarProntuarioPacientes();
  renderizarAgenda();
  renderizarPresencas();
  renderizarContatosWhatsApp();
  atualizarIndicadores();

  if (isAdmin) {
    renderizarFinanceiro();
    atualizarListaClientesExtrato();
  }
}

async function carregarPacientes() {
  const { data, error } = await db
    .from("pacientes_fisioterapia")
    .select("*")
    .order("nome");

  if (error) {
    return mostrarErro("Não foi possível carregar os pacientes.", error);
  }

  pacientes = data || [];
  renderizarPacientes();
}

async function carregarAlunos() {
  const { data, error } = await db
    .from("alunos_pilates")
    .select("*")
    .order("nome");

  if (error) {
    return mostrarErro("Não foi possível carregar os alunos.", error);
  }

  alunos = data || [];
  renderizarAlunos();
}

async function carregarAgendamentos() {
  const { data, error } = await db
    .from("agendamentos")
    .select("*")
    .order("data_hora");

  if (error) {
    return mostrarErro("Não foi possível carregar a agenda.", error);
  }

  agendamentos = data || [];
  renderizarAgenda();
}

async function carregarFinanceiro() {
  if (!isAdmin) {
    lancamentos = [];
    return;
  }

  const { data, error } = await db
    .from("lancamentos_financeiros")
    .select("*")
    .order("data_lancamento", { ascending: false });

  if (error) {
    return mostrarErro("Não foi possível carregar o financeiro.", error);
  }

  lancamentos = data || [];
  renderizarFinanceiro();
}

async function carregarPresencas() {
  const { data, error } = await db
    .from("controle_presencas")
    .select("*")
    .order("data_atendimento", { ascending: false });

  if (error) {
    return mostrarErro("Não foi possível carregar as frequências.", error);
  }

  presencas = data || [];
  renderizarPresencas();
}

// ==========================================
// INDICADORES
// ==========================================

function atualizarIndicadores() {
  colocarTexto("pcount", pacientes.filter(p => p.ativo !== false).length);
  colocarTexto("scount", alunos.filter(a => a.ativo !== false).length);
  colocarTexto("acount", agendamentos.length);

  if (!isAdmin) return;

  let receitas = 0;
  let despesas = 0;

  lancamentos.forEach(function(item) {
    const valor = Number(item.valor) || 0;
    if (item.tipo === "Receita") receitas += valor;
    if (item.tipo === "Despesa") despesas += valor;
  });

  const saldo = receitas - despesas;

  colocarTexto("balance", moeda(saldo));
  colocarTexto("incomeTotal", moeda(receitas));
  colocarTexto("expenseTotal", moeda(despesas));
  colocarTexto("financeBalance", moeda(saldo));
}

function moeda(valor) {
  return Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

// ==========================================
// PACIENTES
// ==========================================

function configurarBuscaPacientes() {
  const tabela = document.getElementById("ptable");
  if (!tabela) return;

  let area = document.getElementById("patientSearchWrap");

  if (!area) {
    area = document.createElement("div");
    area.id = "patientSearchWrap";
    area.style.display = "flex";
    area.style.alignItems = "center";
    area.style.gap = "10px";
    area.style.margin = "0 0 14px";
    area.style.maxWidth = "460px";

    const rotulo = document.createElement("label");
    rotulo.htmlFor = "patientSearch";
    rotulo.textContent = "🔎 Buscar paciente";
    rotulo.style.fontWeight = "600";
    rotulo.style.whiteSpace = "nowrap";

    const busca = document.createElement("input");
    busca.id = "patientSearch";
    busca.type = "search";
    busca.placeholder = "Digite o nome do paciente...";
    busca.setAttribute("aria-label", "Buscar paciente pelo nome");
    busca.style.width = "100%";
    busca.style.minWidth = "0";
    busca.style.padding = "10px 12px";
    busca.style.border = "1px solid #cbd5d1";
    busca.style.borderRadius = "8px";
    busca.addEventListener("input", renderizarPacientes);

    area.append(rotulo, busca);
    tabela.parentNode.insertBefore(area, tabela);
  }
}

function editarPaciente(id) {
  if (!isAdmin) {
    alert("Somente o administrador pode editar os dados dos pacientes.");
    return;
  }

  const paciente = pacientes.find(p => Number(p.id) === Number(id));

  if (!paciente) {
    alert("Paciente não encontrado.");
    return;
  }

  pacienteEditandoId = paciente.id;
  openForm("patient");

  const campos = document.getElementById("fields");
  if (!campos) return;

  Object.entries({
    nome: paciente.nome,
    cpf: paciente.cpf,
    telefone: paciente.telefone,
    data_nascimento: paciente.data_nascimento,
    email: paciente.email,
    endereco: paciente.endereco,
    tipo_atendimento: paciente.tipo_atendimento,
    observacoes: paciente.observacoes
  }).forEach(([nome, valor]) => {
    const campo = campos.querySelector(`[name="${nome}"]`);
    if (campo) campo.value = valor ?? "";
  });

  document.getElementById("formtitle").textContent = "Editar paciente";
}

function renderizarPacientes() {
  const tbody = document.querySelector("#ptable tbody");
  const vazio = document.getElementById("patientEmpty");

  if (!tbody || !vazio) return;

  configurarBuscaPacientes();

  const termo = (document.getElementById("patientSearch")?.value || "")
    .trim()
    .toLocaleLowerCase("pt-BR");

  const lista = pacientes.filter(paciente =>
    String(paciente.nome || "").toLocaleLowerCase("pt-BR").includes(termo)
  );

  tbody.innerHTML = "";

  lista.forEach(function(paciente) {
    const linha = document.createElement("tr");

    linha.innerHTML = `
      <td>${esc(paciente.nome)}</td>
      <td>${esc(paciente.telefone || "—")}</td>
      <td>${esc(paciente.tipo_atendimento || "—")}</td>
      <td>${paciente.ativo === false ? "Inativo" : "Ativo"}</td>
      <td>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn"
            data-editar-paciente="${esc(paciente.id)}">Editar</button>
          <button type="button" class="btn"
            style="color:${paciente.ativo === false ? "#087443" : "#b42318"};"
            data-status-paciente="${esc(paciente.id)}">
            ${paciente.ativo === false ? "Reativar" : "Inativar"}
          </button>
        </div>
      </td>
    `;

    linha.querySelector("[data-editar-paciente]")
      .addEventListener("click", () => editarPaciente(paciente.id));

    linha.querySelector("[data-status-paciente]")
      .addEventListener("click", () => alterarStatusPaciente(paciente.id));

    tbody.appendChild(linha);
  });

  vazio.hidden = lista.length > 0;

  if (!lista.length) {
    vazio.textContent = termo
      ? "Nenhum paciente encontrado com esse nome."
      : "Nenhum paciente cadastrado.";
  }
}

// ==========================================
// INATIVAR OU REATIVAR PACIENTE
// ==========================================

async function alterarStatusPaciente(id) {
  if (!isAdmin) {
    alert("Somente o administrador pode alterar o status dos pacientes.");
    return;
  }

  const paciente = pacientes.find(p => Number(p.id) === Number(id));

  if (!paciente) {
    alert("Paciente não encontrado.");
    return;
  }

  const novoStatus = paciente.ativo === false;
  const acao = novoStatus ? "reativar" : "inativar";

  const confirmacao = confirm(
    "Deseja realmente " + acao + " o paciente " + paciente.nome + "?\n\n" +
    (novoStatus
      ? "O paciente voltará a ficar ativo no sistema."
      : "O paciente ficará inativo, mas seu prontuário, histórico clínico, agendamentos e frequências serão preservados.")
  );

  if (!confirmacao) return;

  const botoes = document.querySelectorAll("[data-status-paciente]");
  botoes.forEach(botao => botao.disabled = true);

  try {
    const { error } = await db
      .from("pacientes_fisioterapia")
      .update({ ativo: novoStatus })
      .eq("id", id);

    if (error) throw error;

    await carregarTudo();

    alert(novoStatus
      ? "Paciente reativado com sucesso!"
      : "Paciente inativado com sucesso! O histórico clínico foi preservado.");

  } catch (erro) {
    console.error("Erro ao alterar status do paciente:", erro);
    alert("Não foi possível alterar o status do paciente.\n\n" + erro.message);
    botoes.forEach(botao => botao.disabled = false);
  }
}

// ==========================================
// ALUNOS
// ==========================================

function renderizarAlunos() {
  const tbody = document.querySelector("#stable tbody");
  const vazio = document.getElementById("studentEmpty");

  if (!tbody || !vazio) return;

  tbody.innerHTML = "";

  alunos.forEach(function(aluno) {
    const linha = document.createElement("tr");

    linha.innerHTML = `
      <td>${esc(aluno.nome)}</td>
      <td>${esc(aluno.plano || "—")}</td>
      <td>${esc(aluno.turma || "—")}</td>
      <td>${aluno.ativo === false ? "Inativo" : "Ativo"}</td>
    `;

    tbody.appendChild(linha);
  });

  vazio.hidden = alunos.length > 0;

  const seletorAnexos = document.getElementById("pilatesAnexoAluno");

  if (seletorAnexos) {
    const valorAnterior = seletorAnexos.value;
    seletorAnexos.innerHTML = '<option value="">Selecione um aluno</option>';

    alunos.forEach(function(aluno) {
      const opcao = document.createElement("option");
      opcao.value = String(aluno.id);
      opcao.textContent = aluno.nome + (aluno.ativo === false ? " (Inativo)" : "");
      seletorAnexos.appendChild(opcao);
    });

    if (valorAnterior && alunos.some(a => String(a.id) === valorAnterior)) {
      seletorAnexos.value = valorAnterior;
    }
  }
}

// ==========================================
// AGENDA
// ==========================================

function nomeAgendamento(item) {
  if (item.modalidade === "Fisioterapia") {
    const pessoa = pacientes.find(
      p => Number(p.id) === Number(item.paciente_id)
    );
    return pessoa ? pessoa.nome : "Paciente não encontrado";
  }

  const aluno = alunos.find(
    a => Number(a.id) === Number(item.aluno_id)
  );

  return aluno ? aluno.nome : "Aluno não encontrado";
}

function renderizarAgenda() {
  const caixaHoje = document.getElementById("agendaItems");
  const caixaCompleta = document.getElementById("agendaItems2");

  if (!caixaHoje || !caixaCompleta) return;

  caixaHoje.innerHTML = "";
  caixaCompleta.innerHTML = "";

  const hoje = dataHoje();

  const doDia = agendamentos.filter(item =>
    String(item.data_hora).slice(0, 10) === hoje
  );

  const lista = [...agendamentos].sort(
    (a, b) => new Date(a.data_hora) - new Date(b.data_hora)
  );

  if (!doDia.length) caixaHoje.textContent = "Nenhum agendamento para hoje.";
  if (!lista.length) caixaCompleta.textContent = "Nenhum agendamento cadastrado.";

  doDia.forEach(item => caixaHoje.appendChild(criarItemAgenda(item)));
  lista.forEach(item => caixaCompleta.appendChild(criarItemAgenda(item)));
}

function criarItemAgenda(item) {
  const elemento = document.createElement("div");
  elemento.className = "item";

  const data = new Date(item.data_hora);
  const horario = data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit"
  });

  const informacao = document.createElement("div");
  const titulo = document.createElement("b");
  const detalhe = document.createElement("small");
  const hora = document.createElement("time");
  const status = document.createElement("span");

  hora.textContent = horario;
  titulo.textContent = nomeAgendamento(item);
  detalhe.textContent = item.modalidade + " • " + (item.status || "Agendado");
  status.textContent = item.status || "Agendado";
  status.className = "status blue";

  informacao.append(titulo, detalhe);
  elemento.append(hora, informacao, status);

  const botoes = document.createElement("div");
  botoes.style.display = "flex";
  botoes.style.gap = "6px";
  botoes.style.marginTop = "8px";

  const editar = document.createElement("button");
  editar.type = "button";
  editar.textContent = "Editar";
  editar.style.padding = "7px 12px";
  editar.style.cursor = "pointer";
  editar.addEventListener("click", () => editarAgendamento(item.id));

  const excluir = document.createElement("button");
  excluir.type = "button";
  excluir.textContent = "Excluir";
  excluir.style.padding = "7px 12px";
  excluir.style.cursor = "pointer";
  excluir.style.color = "#b42318";
  excluir.addEventListener("click", () => excluirAgendamento(item.id));

  botoes.append(editar, excluir);
  elemento.appendChild(botoes);

  return elemento;
}

function editarAgendamento(id) {
  const item = agendamentos.find(a => Number(a.id) === Number(id));

  if (!item) return alert("Agendamento não encontrado.");

  agendamentoEditandoId = item.id;
  openForm("appointment");

  const campos = document.getElementById("fields");
  campos.querySelector('[name="modalidade"]').value = item.modalidade;
  atualizarCampoPessoa(item.modalidade);

  const pessoaId = item.modalidade === "Fisioterapia"
    ? item.paciente_id
    : item.aluno_id;

  campos.querySelector('[name="pessoa_id"]').value = pessoaId;

  const data = new Date(item.data_hora);

  campos.querySelector('[name="data"]').value =
    data.getFullYear() + "-" +
    String(data.getMonth() + 1).padStart(2, "0") + "-" +
    String(data.getDate()).padStart(2, "0");

  campos.querySelector('[name="hora"]').value =
    String(data.getHours()).padStart(2, "0") + ":" +
    String(data.getMinutes()).padStart(2, "0");

  campos.querySelector('[name="profissional"]').value = item.profissional || "";
  campos.querySelector('[name="status"]').value = item.status || "Agendado";
  campos.querySelector('[name="recorrencia"]').value = item.recorrencia || "";
  campos.querySelector('[name="observacoes"]').value = item.observacoes || "";

  document.getElementById("formtitle").textContent = "Editar agendamento";
}

function atualizarCampoPessoa(modalidade) {
  const campoPessoaElemento = document.getElementById("personField");
  if (!campoPessoaElemento) return;

  if (!modalidade) {
    campoPessoaElemento.innerHTML = `
      <label>Selecione primeiro a modalidade</label>
      <select disabled><option>Selecione a modalidade acima</option></select>
    `;
    return;
  }

  const lista = modalidade === "Fisioterapia"
    ? pacientes.filter(p => p.ativo !== false)
    : alunos.filter(a => a.ativo !== false);

  campoPessoaElemento.innerHTML = `
    <div class="field full">
      <label>${modalidade === "Fisioterapia" ? "Paciente" : "Aluno"}</label>
      <select name="pessoa_id" required>
        <option value="">Selecione</option>
        ${lista.map(p => `<option value="${esc(p.id)}">${esc(p.nome)}</option>`).join("")}
      </select>
    </div>
  `;
}

async function excluirAgendamento(id) {
  const item = agendamentos.find(a => Number(a.id) === Number(id));

  if (!item) return alert("Agendamento não encontrado.");

  if (!confirm("Deseja realmente excluir o agendamento de " + nomeAgendamento(item) + "?")) {
    return;
  }

  const { error } = await db
    .from("agendamentos")
    .delete()
    .eq("id", id);

  if (error) {
    console.error(error);
    alert("Não foi possível excluir: " + error.message);
    return;
  }

  alert("Agendamento excluído.");
  await carregarTudo();
}

// ==========================================
// FINANCEIRO
// ==========================================

function obterNomeClienteLancamento(item) {
  if (item.paciente_id) {
    const paciente = pacientes.find(p => Number(p.id) === Number(item.paciente_id));
    return paciente ? paciente.nome : "Paciente não localizado";
  }

  if (item.aluno_id) {
    const aluno = alunos.find(a => Number(a.id) === Number(item.aluno_id));
    return aluno ? aluno.nome : "Aluno não localizado";
  }

  return "Sem cliente vinculado";
}

function renderizarFinanceiro() {
  if (!isAdmin) return;

  const tbody = document.querySelector("#ftable tbody");
  const vazio = document.getElementById("financeEmpty");

  if (!tbody || !vazio) return;

  tbody.innerHTML = "";

  lancamentos.forEach(function(item) {
    const linha = document.createElement("tr");

    const vencimento = item.vencimento
      ? formatarData(item.vencimento)
      : "—";

    const cliente = obterNomeClienteLancamento(item);

    linha.innerHTML = `
      <td>
        ${esc(item.descricao)}
        <small style="display:block;color:#74838b;margin-top:3px;">
          ${esc(cliente)}
        </small>
      </td>
      <td>${esc(item.modalidade || "—")}</td>
      <td>${esc(item.tipo)}</td>
      <td>${moeda(item.valor)}</td>
      <td>${vencimento}</td>
      <td>
        ${esc(item.status || "—")}
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">
          ${item.tipo === "Receita" && item.status === "Pago"
            ? `<button type="button" class="btn" data-recibo="${esc(item.id)}">Emitir recibo</button>`
            : ""}
          ${item.tipo === "Receita" && (item.paciente_id || item.aluno_id)
            ? `<button type="button" class="btn secondary" data-extrato="${esc(item.id)}">Ver extrato</button>`
            : ""}
        </div>
      </td>
    `;

    const botaoRecibo = linha.querySelector("[data-recibo]");
    if (botaoRecibo) {
      botaoRecibo.addEventListener("click", () => emitirRecibo(item.id));
    }

    const botaoExtrato = linha.querySelector("[data-extrato]");
    if (botaoExtrato) {
      botaoExtrato.addEventListener("click", () => abrirExtratoDoLancamento(item.id));
    }

    tbody.appendChild(linha);
  });

  vazio.hidden = lancamentos.length > 0;

  criarAreaExtratoFinanceiro();
  atualizarListaClientesExtrato();
}

// ==========================================
// RECIBO DE PAGAMENTO
// ==========================================

function emitirRecibo(lancamentoId) {
  if (!isAdmin) {
    alert("Somente o administrador pode emitir recibos.");
    return;
  }

  const item = lancamentos.find(l => Number(l.id) === Number(lancamentoId));

  if (!item) {
    alert("Lançamento não encontrado.");
    return;
  }

  if (item.tipo !== "Receita" || item.status !== "Pago") {
    alert("O recibo só pode ser emitido para uma receita com status Pago.");
    return;
  }

  const nomeCliente = obterNomeClienteLancamento(item);

  if (nomeCliente === "Sem cliente vinculado" ||
      nomeCliente === "Paciente não localizado" ||
      nomeCliente === "Aluno não localizado") {
    alert("Este lançamento não possui um cliente válido vinculado. Os lançamentos antigos continuam preservados, mas não é possível emitir um recibo individual sem identificar o pagador.");
    return;
  }

  const dataPagamento = item.data_lancamento || item.created_at || dataHoje();
  const descricao = item.descricao || "Pagamento de serviço";
  const modalidade = item.modalidade || "—";

  const janela = window.open("", "_blank");

  if (!janela) {
    alert("O navegador bloqueou a janela do recibo. Permita pop-ups para este site.");
    return;
  }

  janela.document.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Recibo de pagamento</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          color: #263238;
          margin: 40px;
          line-height: 1.6;
        }
        .recibo {
          max-width: 760px;
          margin: 30px auto;
          border: 1px solid #cbd5d1;
          border-top: 8px solid #004f49;
          border-radius: 10px;
          padding: 35px;
        }
        h1 { color: #004f49; text-align: center; }
        .valor {
          font-size: 25px;
          font-weight: bold;
          text-align: center;
          margin: 30px 0;
        }
        .linha {
          border-bottom: 1px solid #e5ebed;
          padding: 12px 0;
        }
        .assinatura {
          margin-top: 65px;
          text-align: center;
        }
        .assinatura span {
          display: inline-block;
          width: 280px;
          border-top: 1px solid #333;
          padding-top: 8px;
        }
        @media print {
          body { margin: 10mm; }
          .recibo { border: 1px solid #999; border-top: 6px solid #004f49; }
        }
      </style>
    </head>
    <body>
      <div class="recibo">
        <h1>RECIBO DE PAGAMENTO</h1>
        <p style="text-align:center;">JULIO CARNEIRO — FISIOTERAPIA E STUDIO PILATES</p>

        <div class="valor">${moeda(item.valor)}</div>

        <p>
          Recebemos de <strong>${esc(nomeCliente)}</strong> a importância de
          <strong>${moeda(item.valor)}</strong>, referente a
          <strong>${esc(descricao)}</strong>.
        </p>

        <div class="linha"><strong>Cliente:</strong> ${esc(nomeCliente)}</div>
        <div class="linha"><strong>Modalidade:</strong> ${esc(modalidade)}</div>
        <div class="linha"><strong>Descrição:</strong> ${esc(descricao)}</div>
        <div class="linha"><strong>Data do pagamento:</strong> ${esc(formatarData(dataPagamento))}</div>
        <div class="linha"><strong>Status:</strong> Pago</div>
        <div class="linha"><strong>Número do lançamento:</strong> ${esc(item.id)}</div>

        <p style="margin-top:35px;">
          Declaramos que o valor acima foi recebido integralmente.
        </p>

        <div class="assinatura">
          <span>JULIO CARNEIRO</span>
        </div>
      </div>

      <script>
        window.onload = function() {
          window.print();
        };
      <\/script>
    </body>
    </html>
  `);

  janela.document.close();
}

// ==========================================
// EXTRATO INDIVIDUAL — ÁREA DO FINANCEIRO
// ==========================================

function criarAreaExtratoFinanceiro() {
  if (!isAdmin) return;

  const pagina = document.getElementById("financeiro");
  if (!pagina) return;

  let area = document.getElementById("areaExtratoFinanceiro");
  if (area) return;

  area = document.createElement("section");
  area.id = "areaExtratoFinanceiro";
  area.style.marginTop = "24px";

  area.innerHTML = `
    <div class="card" style="padding:20px;">
      <h2 style="margin-top:0;">Extrato de pagamentos por cliente</h2>
      <p style="color:#74838b;">
        Consulte os pagamentos registrados para um paciente ou aluno e imprima o extrato.
      </p>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:16px 0;">
        <div class="field">
          <label for="extratoCliente">Paciente ou aluno</label>
          <select id="extratoCliente">
            <option value="">Selecione um cliente</option>
          </select>
        </div>

        <div class="field">
          <label for="extratoInicio">Data inicial</label>
          <input id="extratoInicio" type="date">
        </div>

        <div class="field">
          <label for="extratoFim">Data final</label>
          <input id="extratoFim" type="date">
        </div>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0;">
        <button type="button" class="btn" id="btnConsultarExtrato">
          Consultar extrato
        </button>
        <button type="button" class="btn secondary" id="btnImprimirExtrato" disabled>
          Imprimir / salvar PDF
        </button>
      </div>

      <p id="mensagemExtrato" style="color:#74838b;"></p>
      <div id="resultadoExtrato"></div>
    </div>
  `;

  const tabela = document.getElementById("ftable");
  if (tabela?.parentNode) {
    tabela.parentNode.insertBefore(area, tabela.nextSibling);
  } else {
    pagina.appendChild(area);
  }

  document.getElementById("btnConsultarExtrato")
    .addEventListener("click", consultarExtrato);

  document.getElementById("btnImprimirExtrato")
    .addEventListener("click", imprimirExtrato);
}

function atualizarListaClientesExtrato() {
  if (!isAdmin) return;

  const select = document.getElementById("extratoCliente");
  if (!select) return;

  const valorAnterior = select.value;

  select.innerHTML = '<option value="">Selecione um cliente</option>';

  const opcoes = [
    ...pacientes.map(p => ({
      chave: "Fisioterapia:" + p.id,
      nome: p.nome,
      modalidade: "Fisioterapia",
      id: p.id,
      inativo: p.ativo === false
    })),
    ...alunos.map(a => ({
      chave: "Pilates:" + a.id,
      nome: a.nome,
      modalidade: "Pilates",
      id: a.id,
      inativo: a.ativo === false
    }))
  ].sort((a, b) =>
    String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR")
  );

  opcoes.forEach(function(pessoa) {
    const option = document.createElement("option");
    option.value = pessoa.chave;
    option.textContent =
      pessoa.nome + " — " + pessoa.modalidade +
      (pessoa.inativo ? " (Inativo)" : "");
    select.appendChild(option);
  });

  if (valorAnterior && opcoes.some(p => p.chave === valorAnterior)) {
    select.value = valorAnterior;
  }
}

let extratoAtual = null;

async function consultarExtrato() {
  if (!isAdmin) return;

  const select = document.getElementById("extratoCliente");
  const inicio = document.getElementById("extratoInicio")?.value || "";
  const fim = document.getElementById("extratoFim")?.value || "";
  const mensagem = document.getElementById("mensagemExtrato");
  const resultado = document.getElementById("resultadoExtrato");
  const botaoImprimir = document.getElementById("btnImprimirExtrato");

  if (!select?.value) {
    alert("Selecione um paciente ou aluno.");
    return;
  }

  if (inicio && fim && inicio > fim) {
    alert("A data inicial não pode ser posterior à data final.");
    return;
  }

  const [modalidade, idTexto] = select.value.split(":");
  const pessoaId = Number(idTexto);

  const pessoa = modalidade === "Fisioterapia"
    ? pacientes.find(p => Number(p.id) === pessoaId)
    : alunos.find(a => Number(a.id) === pessoaId);

  if (!pessoa) {
    alert("Não foi possível localizar esse cliente.");
    return;
  }

  if (mensagem) mensagem.textContent = "Consultando pagamentos...";
  if (resultado) resultado.innerHTML = "";
  if (botaoImprimir) botaoImprimir.disabled = true;

  let consulta = db
    .from("lancamentos_financeiros")
    .select("*")
    .eq("tipo", "Receita")
    .eq("status", "Pago")
    .order("data_lancamento", { ascending: false });

  if (modalidade === "Fisioterapia") {
    consulta = consulta.eq("paciente_id", pessoaId);
  } else {
    consulta = consulta.eq("aluno_id", pessoaId);
  }

  if (inicio) consulta = consulta.gte("data_lancamento", inicio);
  if (fim) consulta = consulta.lte("data_lancamento", fim);

  const { data, error } = await consulta;

  if (error) {
    console.error("Erro ao consultar extrato:", error);
    if (mensagem) mensagem.textContent = "Não foi possível consultar o extrato: " + error.message;
    return;
  }

  const pagamentos = data || [];
  const total = pagamentos.reduce(
    (soma, item) => soma + (Number(item.valor) || 0),
    0
  );

  extratoAtual = {
    pessoa,
    pessoaId,
    modalidade,
    inicio,
    fim,
    pagamentos,
    total
  };

  if (!pagamentos.length) {
    if (mensagem) {
      mensagem.textContent = "Nenhum pagamento encontrado para esse cliente no período selecionado.";
    }
    return;
  }

  const linhas = pagamentos.map(item => `
    <tr>
      <td>${esc(formatarData(item.data_lancamento || item.created_at))}</td>
      <td>${esc(item.descricao || "Pagamento")}</td>
      <td>${moeda(item.valor)}</td>
      <td>${esc(item.status || "Pago")}</td>
    </tr>
  `).join("");

  resultado.innerHTML = `
    <div style="overflow-x:auto;">
      <table style="width:100%;border-collapse:collapse;margin-top:12px;">
        <thead>
          <tr>
            <th style="text-align:left;padding:10px;border-bottom:1px solid #ddd;">Data</th>
            <th style="text-align:left;padding:10px;border-bottom:1px solid #ddd;">Descrição</th>
            <th style="text-align:left;padding:10px;border-bottom:1px solid #ddd;">Valor</th>
            <th style="text-align:left;padding:10px;border-bottom:1px solid #ddd;">Status</th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
        <tfoot>
          <tr>
            <th colspan="2" style="text-align:right;padding:12px;">Total recebido:</th>
            <th colspan="2" style="text-align:left;padding:12px;">${moeda(total)}</th>
          </tr>
        </tfoot>
      </table>
    </div>
  `;

  if (mensagem) {
    mensagem.textContent =
      pagamentos.length + " pagamento(s) encontrado(s). Total: " + moeda(total);
  }

  if (botaoImprimir) botaoImprimir.disabled = false;
}

function abrirExtratoDoLancamento(lancamentoId) {
  const item = lancamentos.find(l => Number(l.id) === Number(lancamentoId));
  if (!item) return;

  criarAreaExtratoFinanceiro();

  const select = document.getElementById("extratoCliente");
  if (!select) return;

  const chave = item.paciente_id
    ? "Fisioterapia:" + item.paciente_id
    : item.aluno_id
      ? "Pilates:" + item.aluno_id
      : "";

  if (!chave) {
    alert("Este lançamento não possui cliente vinculado.");
    return;
  }

  select.value = chave;

  document.getElementById("areaExtratoFinanceiro")?.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });

  consultarExtrato();
}

function imprimirExtrato() {
  if (!extratoAtual) {
    alert("Consulte um extrato antes de imprimir.");
    return;
  }

  const e = extratoAtual;

  const linhas = e.pagamentos.map(item => `
    <tr>
      <td>${esc(formatarData(item.data_lancamento || item.created_at))}</td>
      <td>${esc(item.descricao || "Pagamento")}</td>
      <td>${moeda(item.valor)}</td>
    </tr>
  `).join("");

  const periodo = e.inicio || e.fim
    ? `${e.inicio ? formatarData(e.inicio) : "Início não definido"} até ${e.fim ? formatarData(e.fim) : "Até hoje"}`
    : "Todo o período";

  const janela = window.open("", "_blank");

  if (!janela) {
    alert("O navegador bloqueou a janela de impressão. Permita pop-ups para este site.");
    return;
  }

  janela.document.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Extrato de pagamentos</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          color: #263238;
          margin: 35px;
          line-height: 1.5;
        }
        h1, h2 { color: #004f49; }
        h1 { border-bottom: 2px solid #004f49; padding-bottom: 12px; }
        table { width: 100%; border-collapse: collapse; margin-top: 25px; }
        th, td { text-align: left; padding: 12px 8px; border-bottom: 1px solid #ddd; }
        .total { text-align: right; font-size: 20px; font-weight: bold; margin-top: 25px; }
        @media print { body { margin: 15mm; } }
      </style>
    </head>
    <body>
      <h1>EXTRATO DE PAGAMENTOS</h1>
      <p><strong>JULIO CARNEIRO — FISIOTERAPIA E STUDIO PILATES</strong></p>
      <p><strong>Cliente:</strong> ${esc(e.pessoa.nome)}</p>
      <p><strong>Modalidade:</strong> ${esc(e.modalidade)}</p>
      <p><strong>Período:</strong> ${esc(periodo)}</p>

      <table>
        <thead>
          <tr>
            <th>Data</th>
            <th>Descrição</th>
            <th>Valor</th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>

      <p class="total">Total recebido: ${moeda(e.total)}</p>
      <p>Extrato gerado em ${formatarData(dataHoje())}.</p>

      <script>
        window.onload = function() {
          window.print();
        };
      <\/script>
    </body>
    </html>
  `);

  janela.document.close();
}
// ==========================================
// FREQUÊNCIAS
// ==========================================

function renderizarPresencas() {
  const tabelaFisio = document.querySelector("#attendanceFisioTable tbody");
  const tabelaPilates = document.querySelector("#attendancePilatesTable tbody");
  const vazioFisio = document.getElementById("attendanceFisioEmpty");
  const vazioPilates = document.getElementById("attendancePilatesEmpty");

  if (!tabelaFisio || !tabelaPilates || !vazioFisio || !vazioPilates) return;

  tabelaFisio.innerHTML = "";
  tabelaPilates.innerHTML = "";

  const registrosFisio = presencas.filter(p => p.modalidade === "Fisioterapia");
  const registrosPilates = presencas.filter(p => p.modalidade === "Pilates");

  registrosFisio.forEach(function(item) {
    const pessoa = pacientes.find(p => Number(p.id) === Number(item.paciente_id));
    const linha = document.createElement("tr");

    linha.innerHTML = `
      <td>${esc(pessoa ? pessoa.nome : "Paciente não encontrado")}</td>
      <td>${formatarData(item.data_atendimento)}</td>
      <td>${esc(item.status)}</td>
      <td>${esc(item.observacoes || "—")}</td>
    `;

    tabelaFisio.appendChild(linha);
  });

  registrosPilates.forEach(function(item) {
    const pessoa = alunos.find(a => Number(a.id) === Number(item.aluno_id));
    const linha = document.createElement("tr");

    linha.innerHTML = `
      <td>${esc(pessoa ? pessoa.nome : "Aluno não encontrado")}</td>
      <td>${formatarData(item.data_atendimento)}</td>
      <td>${esc(item.status)}</td>
      <td>${esc(item.observacoes || "—")}</td>
    `;

    tabelaPilates.appendChild(linha);
  });

  vazioFisio.hidden = registrosFisio.length > 0;
  vazioPilates.hidden = registrosPilates.length > 0;
}

// ==========================================
// RELATÓRIOS
// ==========================================

function gerarRelatorios() {
  const inicio = document.getElementById("relatorioInicio")?.value || "";
  const fim = document.getElementById("relatorioFim")?.value || "";
  const modalidade = document.getElementById("relatorioModalidade")?.value || "Todas";
  const mensagem = document.getElementById("relatorioMensagem");

  if (inicio && fim && inicio > fim) {
    if (mensagem) mensagem.textContent = "A data inicial não pode ser posterior à data final.";
    return;
  }

  function dentroDoPeriodo(data) {
    if (!data) return false;

    const dia = String(data).slice(0, 10);

    if (inicio && dia < inicio) return false;
    if (fim && dia > fim) return false;

    return true;
  }

  function modalidadeIncluida(valor) {
    return modalidade === "Todas" || valor === modalidade;
  }

  const pacientesAtivos = modalidadeIncluida("Fisioterapia")
    ? pacientes.filter(p => p.ativo !== false).length
    : 0;

  const alunosAtivos = modalidadeIncluida("Pilates")
    ? alunos.filter(a => a.ativo !== false).length
    : 0;

  const presencasFiltradas = presencas.filter(item =>
    modalidadeIncluida(item.modalidade) &&
    dentroDoPeriodo(item.data_atendimento)
  );

  const totalPresencas = presencasFiltradas.filter(
    p => p.status === "Presente"
  ).length;

  const totalFaltas = presencasFiltradas.filter(
    p => p.status === "Falta" || p.status === "Falta justificada"
  ).length;

  const reposicoes = presencasFiltradas.filter(
    p => p.modalidade === "Pilates" && p.status === "Reposição pendente"
  ).length;

  let recebido = 0;
  let pendente = 0;
  let atrasado = 0;
  let despesas = 0;

  if (isAdmin) {
    const lancamentosFiltrados = lancamentos.filter(item =>
      modalidadeIncluida(item.modalidade || "Geral") &&
      dentroDoPeriodo(item.data_lancamento)
    );

    recebido = lancamentosFiltrados
      .filter(item => item.tipo === "Receita" && item.status === "Pago")
      .reduce((total, item) => total + (Number(item.valor) || 0), 0);

    pendente = lancamentosFiltrados
      .filter(item => item.tipo === "Receita" && item.status === "Pendente")
      .reduce((total, item) => total + (Number(item.valor) || 0), 0);

    atrasado = lancamentosFiltrados
      .filter(item => item.tipo === "Receita" && item.status === "Atrasado")
      .reduce((total, item) => total + (Number(item.valor) || 0), 0);

    despesas = lancamentosFiltrados
      .filter(item => item.tipo === "Despesa" && item.status === "Pago")
      .reduce((total, item) => total + (Number(item.valor) || 0), 0);

    colocarTexto("relatorioRecebido", moeda(recebido));
    colocarTexto("relatorioPendente", moeda(pendente));
    colocarTexto("relatorioAtrasado", moeda(atrasado));
    colocarTexto("relatorioDespesas", moeda(despesas));
  }

  relatorioAtual = {
    inicio,
    fim,
    modalidade,
    pacientesAtivos,
    alunosAtivos,
    totalPresencas,
    totalFaltas,
    reposicoes,
    recebido,
    pendente,
    atrasado,
    despesas
  };

  colocarTexto("relatorioPacientes", pacientesAtivos);
  colocarTexto("relatorioAlunos", alunosAtivos);
  colocarTexto("relatorioPresencas", totalPresencas);
  colocarTexto("relatorioFaltas", totalFaltas);
  colocarTexto("relatorioReposicoes", reposicoes);

  const resumo = document.getElementById("relatorioResumo");

  if (resumo) {
    const periodo = inicio || fim
      ? `${inicio ? formatarData(inicio) : "Início não definido"} até ${fim ? formatarData(fim) : "Hoje"}`
      : "Todo o período";

    let texto =
      `Relatório de ${modalidade}. Período: ${periodo}. ` +
      `${totalPresencas} presença(s), ${totalFaltas} falta(s) e ` +
      `${reposicoes} reposição(ões) pendente(s).`;

    if (isAdmin) {
      texto +=
        ` Receitas recebidas: ${moeda(recebido)}.` +
        ` Receitas pendentes: ${moeda(pendente)}.` +
        ` Receitas atrasadas: ${moeda(atrasado)}.` +
        ` Despesas pagas: ${moeda(despesas)}.`;
    }

    resumo.textContent = texto;
  }

  if (mensagem) mensagem.textContent = "Relatórios atualizados com os dados cadastrados.";
}

function colocarTexto(id, valor) {
  const elemento = document.getElementById(id);
  if (elemento) elemento.textContent = valor;
}

function imprimirRelatorios() {
  if (!relatorioAtual) gerarRelatorios();

  if (!relatorioAtual) {
    alert("Não foi possível gerar os relatórios. Verifique os filtros.");
    return;
  }

  const r = relatorioAtual;

  const periodo = r.inicio || r.fim
    ? `${r.inicio ? formatarData(r.inicio) : "Não definido"} até ${r.fim ? formatarData(r.fim) : "Não definido"}`
    : "Todo o período";

  const financeiroHTML = isAdmin ? `
    <h2>Financeiro</h2>
    <div class="item">Receitas recebidas: <strong>${moeda(r.recebido)}</strong></div>
    <div class="item">Receitas pendentes: <strong>${moeda(r.pendente)}</strong></div>
    <div class="item">Receitas atrasadas: <strong>${moeda(r.atrasado)}</strong></div>
    <div class="item">Despesas pagas: <strong>${moeda(r.despesas)}</strong></div>
  ` : "";

  const janela = window.open("", "_blank");

  if (!janela) {
    alert("O navegador bloqueou a janela de impressão. Permita pop-ups para este site.");
    return;
  }

  janela.document.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Relatórios - Julio Carneiro</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          color: #243238;
          margin: 35px;
          line-height: 1.5;
        }
        h1, h2 { color: #004f49; }
        h1 {
          border-bottom: 2px solid #004f49;
          padding-bottom: 12px;
        }
        .item {
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 12px;
          margin: 10px 0;
        }
        @media print {
          body { margin: 15mm; }
        }
      </style>
    </head>
    <body>
      <h1>Relatório de Gestão</h1>
      <p><strong>Modalidade:</strong> ${esc(r.modalidade)}</p>
      <p><strong>Período:</strong> ${esc(periodo)}</p>

      <h2>Cadastros ativos</h2>
      <div class="item">Pacientes ativos: <strong>${r.pacientesAtivos}</strong></div>
      <div class="item">Alunos ativos: <strong>${r.alunosAtivos}</strong></div>

      <h2>Frequência</h2>
      <div class="item">Presenças: <strong>${r.totalPresencas}</strong></div>
      <div class="item">Faltas: <strong>${r.totalFaltas}</strong></div>
      <div class="item">Reposições pendentes: <strong>${r.reposicoes}</strong></div>

      ${financeiroHTML}

      <p>Relatório gerado em ${formatarData(dataHoje())}.</p>

      <script>
        window.onload = function() {
          window.print();
        };
      <\/script>
    </body>
    </html>
  `);

  janela.document.close();
}

// ==========================================
// PRONTUÁRIO CLÍNICO
// ==========================================

function carregarProntuarioPacientes() {
  const select = document.getElementById("prontuarioPaciente");
  if (!select) return;

  const valorAnterior = select.value;
  select.innerHTML = '<option value="">Selecione um paciente</option>';

  pacientes.forEach(function(paciente) {
    const option = document.createElement("option");
    option.value = paciente.id;
    option.textContent = paciente.nome +
      (paciente.ativo === false ? " (Inativo)" : "");
    select.appendChild(option);
  });

  if (valorAnterior && pacientes.some(p => String(p.id) === valorAnterior)) {
    select.value = valorAnterior;
  }
}

// ==========================================
// LISTA DE PRONTUÁRIOS SALVOS
// ==========================================

async function carregarListaProntuarios() {
  const tbody = document.querySelector("#prontuariosSalvosTable tbody");
  const vazio = document.getElementById("prontuariosSalvosEmpty");
  const mensagem = document.getElementById("prontuariosSalvosMensagem");

  if (!tbody || !vazio) return;

  if (mensagem) mensagem.textContent = "Carregando prontuários...";

  try {
    const { data, error } = await db
      .from("prontuarios")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const registrosPorPaciente = new Map();

    (data || []).forEach(function(registro) {
      const chave = String(registro.paciente_id);

      if (!registrosPorPaciente.has(chave)) {
        registrosPorPaciente.set(chave, registro);
      }
    });

    prontuariosSalvos = Array.from(registrosPorPaciente.values());
    renderizarListaProntuarios();

    if (mensagem) {
      mensagem.textContent = prontuariosSalvos.length
        ? prontuariosSalvos.length + " prontuário(s) encontrado(s)."
        : "";
    }

  } catch (erro) {
    console.error("Erro ao carregar prontuários:", erro);

    if (mensagem) {
      mensagem.textContent =
        "Não foi possível carregar os prontuários: " + erro.message;
    }
  }
}

function renderizarListaProntuarios() {
  const tabela = document.getElementById("prontuariosSalvosTable");
  const tbody = document.querySelector("#prontuariosSalvosTable tbody");
  const vazio = document.getElementById("prontuariosSalvosEmpty");

  if (!tabela || !tbody || !vazio) return;

  let busca = document.getElementById("prontuarioSearch");

  if (!busca) {
    const area = document.createElement("div");
    area.id = "prontuarioSearchWrap";
    area.style.margin = "0 0 14px";
    area.style.maxWidth = "460px";

    const rotulo = document.createElement("label");
    rotulo.htmlFor = "prontuarioSearch";
    rotulo.textContent = "🔎 Buscar prontuário por paciente";

    busca = document.createElement("input");
    busca.id = "prontuarioSearch";
    busca.type = "search";
    busca.placeholder = "Digite o nome do paciente...";
    busca.setAttribute("aria-label", "Buscar prontuário pelo nome do paciente");
    busca.style.display = "block";
    busca.style.width = "100%";
    busca.style.boxSizing = "border-box";
    busca.style.marginTop = "6px";
    busca.style.padding = "10px 12px";
    busca.style.border = "1px solid #cbd5d1";
    busca.style.borderRadius = "8px";
    busca.addEventListener("input", renderizarListaProntuarios);

    area.append(rotulo, busca);
    tabela.parentNode.insertBefore(area, tabela);
  }

  const termo = busca.value.trim().toLocaleLowerCase("pt-BR");

  const listaFiltrada = prontuariosSalvos.filter(registro => {
    const paciente = pacientes.find(p =>
      Number(p.id) === Number(registro.paciente_id)
    );

    return String(paciente?.nome || "")
      .toLocaleLowerCase("pt-BR")
      .includes(termo);
  });

  tbody.innerHTML = "";

  listaFiltrada.forEach(function(registro) {
    const paciente = pacientes.find(p =>
      Number(p.id) === Number(registro.paciente_id)
    );

    const linha = document.createElement("tr");

    const nome = document.createElement("td");
    nome.textContent = paciente
      ? paciente.nome + (paciente.ativo === false ? " (Inativo)" : "")
      : "Paciente não encontrado";

    const data = document.createElement("td");
    data.textContent = registro.created_at
      ? formatarDataHora(registro.created_at)
      : "—";

    const acao = document.createElement("td");

    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "btn";
    botao.textContent = "Abrir / editar prontuário";
    botao.addEventListener("click", function() {
      abrirProntuarioDoPaciente(registro.paciente_id);
    });

    acao.appendChild(botao);
    linha.append(nome, data, acao);
    tbody.appendChild(linha);
  });

  vazio.hidden = listaFiltrada.length > 0;

  if (!listaFiltrada.length) {
    vazio.textContent = termo
      ? "Nenhum prontuário encontrado para esse paciente."
      : "Nenhum prontuário salvo.";
  }
}

async function abrirProntuarioDoPaciente(pacienteId) {
  const botaoNav = document.querySelector('.nav button[data-page="prontuario"]');
  const pagina = document.getElementById("prontuario");

  document.querySelectorAll(".nav button").forEach(item => {
    item.classList.remove("active");
  });

  document.querySelectorAll(".page").forEach(item => {
    item.classList.remove("active");
  });

  if (botaoNav) botaoNav.classList.add("active");
  if (pagina) pagina.classList.add("active");

  carregarProntuarioPacientes();

  const select = document.getElementById("prontuarioPaciente");
  if (!select) return;

  select.value = String(pacienteId);

  if (!select.value) {
    alert("Não foi possível localizar esse paciente.");
    return;
  }

  await carregarProntuarioPaciente();
  await carregarAnexosHistorico("Fisioterapia", pacienteId, "listaAnexosFisio");
}

// ==========================================
// CARREGAR PRONTUÁRIO DO PACIENTE
// ==========================================

async function carregarProntuarioPaciente() {
  const select = document.getElementById("prontuarioPaciente");
  const mensagem = document.getElementById("prontuarioMensagem");
  const historico = document.getElementById("historicoProntuario");

  if (!select) return;

  const pacienteId = select.value;

  prontuarioAtual = null;
  evolucoesAtuais = [];
  cancelarEdicaoEvolucao(false);

  if (mensagem) mensagem.textContent = "";
  if (historico) historico.innerHTML = "";

  limparCamposSOAP();

  if (!pacienteId) {
    preencherCampo("prontuarioAnamnese", "");
    preencherCampo("prontuarioAvaliacao", "");
    preencherCampo("prontuarioPlano", "");
    preencherCampo("prontuarioReavaliacao", "");
    preencherCampo("prontuarioAlta", "");

    if (historico) {
      historico.textContent = "Selecione um paciente para visualizar o histórico.";
    }
    return;
  }

  if (mensagem) mensagem.textContent = "Carregando prontuário...";

  try {
    const resultadoProntuario = await db
      .from("prontuarios")
      .select("*")
      .eq("paciente_id", pacienteId)
      .order("created_at", { ascending: false })
      .limit(1);

    if (resultadoProntuario.error) throw resultadoProntuario.error;

    prontuarioAtual = resultadoProntuario.data?.length
      ? resultadoProntuario.data[0]
      : null;

    const resultadoEvolucoes = await db
      .from("evolucoes_clinicas")
      .select("*")
      .eq("paciente_id", pacienteId)
      .order("data_atendimento", { ascending: false });

    if (resultadoEvolucoes.error) throw resultadoEvolucoes.error;

    evolucoesAtuais = resultadoEvolucoes.data || [];

    preencherCampo("prontuarioAnamnese", prontuarioAtual?.anamnese || "");
    preencherCampo("prontuarioAvaliacao", prontuarioAtual?.avaliacao || "");
    preencherCampo("prontuarioPlano", prontuarioAtual?.plano_tratamento || "");
    preencherCampo("prontuarioReavaliacao", prontuarioAtual?.reavaliacao || "");
    preencherCampo("prontuarioAlta", prontuarioAtual?.alta || "");

    renderizarHistoricoProntuario();

    if (mensagem) {
      mensagem.textContent = prontuarioAtual
        ? "Prontuário carregado."
        : "Este paciente ainda não possui um prontuário salvo.";
    }

  } catch (erro) {
    console.error("Erro ao carregar prontuário:", erro);

    if (mensagem) {
      mensagem.textContent = "Não foi possível carregar o prontuário: " + erro.message;
    }
  }
}

function preencherCampo(id, valor) {
  const elemento = document.getElementById(id);
  if (elemento) elemento.value = valor;
}

function obterValor(id) {
  const elemento = document.getElementById(id);
  return elemento ? elemento.value.trim() : "";
}

function limparCamposSOAP() {
  preencherCampo("prontuarioSubjetivo", "");
  preencherCampo("prontuarioObjetivo", "");
  preencherCampo("prontuarioAvaliacaoSOAP", "");
  preencherCampo("prontuarioConduta", "");
}

function renderizarHistoricoProntuario() {
  const historico = document.getElementById("historicoProntuario");
  if (!historico) return;

  historico.innerHTML = "";

  if (!evolucoesAtuais.length) {
    historico.textContent = "Nenhuma evolução clínica registrada.";
    return;
  }

  evolucoesAtuais.forEach(function(evolucao) {
    const bloco = document.createElement("div");
    bloco.className = "item";

    const topo = document.createElement("div");
    topo.style.display = "flex";
    topo.style.justifyContent = "space-between";
    topo.style.alignItems = "center";
    topo.style.gap = "10px";
    topo.style.flexWrap = "wrap";

    const titulo = document.createElement("b");
    titulo.textContent = "Evolução — " + formatarDataHora(evolucao.data_atendimento);

    const botaoEditar = document.createElement("button");
    botaoEditar.type = "button";
    botaoEditar.className = "btn";
    botaoEditar.textContent = "Editar evolução";
    botaoEditar.addEventListener("click", () => editarEvolucaoClinica(evolucao.id));

    topo.append(titulo, botaoEditar);
    bloco.appendChild(topo);

    const campos = [
      ["Subjetivo", evolucao.subjetivo],
      ["Objetivo", evolucao.objetivo],
      ["Avaliação", evolucao.avaliacao],
      ["Plano / Conduta", evolucao.plano]
    ];

    campos.forEach(function(campo) {
      const paragrafo = document.createElement("p");
      const rotulo = document.createElement("strong");

      rotulo.textContent = campo[0] + ": ";
      paragrafo.appendChild(rotulo);
      paragrafo.appendChild(document.createTextNode(campo[1] || "—"));
      bloco.appendChild(paragrafo);
    });

    historico.appendChild(bloco);
  });
}

// ==========================================
// EDIÇÃO DE EVOLUÇÃO SOAP
// ==========================================

function configurarBotaoCancelarEdicaoSOAP() {
  const botaoSalvar = document.querySelector(
    '#prontuario button[onclick="salvarProntuario()"]'
  );

  if (!botaoSalvar) return;

  let botaoCancelar = document.getElementById("cancelarEdicaoSOAP");

  if (!botaoCancelar) {
    botaoCancelar = document.createElement("button");
    botaoCancelar.type = "button";
    botaoCancelar.id = "cancelarEdicaoSOAP";
    botaoCancelar.className = "btn";
    botaoCancelar.textContent = "Cancelar edição da evolução";
    botaoCancelar.style.marginLeft = "8px";
    botaoCancelar.hidden = true;

    botaoCancelar.addEventListener("click", () => {
      cancelarEdicaoEvolucao(true);
    });

    botaoSalvar.insertAdjacentElement("afterend", botaoCancelar);
  }
}

function editarEvolucaoClinica(id) {
  const evolucao = evolucoesAtuais.find(
    item => String(item.id) === String(id)
  );

  if (!evolucao) {
    alert("Não foi possível localizar essa evolução clínica.");
    return;
  }

  evolucaoEditandoId = evolucao.id;

  preencherCampo("prontuarioSubjetivo", evolucao.subjetivo || "");
  preencherCampo("prontuarioObjetivo", evolucao.objetivo || "");
  preencherCampo("prontuarioAvaliacaoSOAP", evolucao.avaliacao || "");
  preencherCampo("prontuarioConduta", evolucao.plano || "");

  const botaoSalvar = document.querySelector(
    '#prontuario button[onclick="salvarProntuario()"]'
  );

  configurarBotaoCancelarEdicaoSOAP();

  if (botaoSalvar) botaoSalvar.textContent = "Atualizar evolução";

  const botaoCancelar = document.getElementById("cancelarEdicaoSOAP");
  if (botaoCancelar) botaoCancelar.hidden = false;

  const mensagem = document.getElementById("prontuarioMensagem");

  if (mensagem) {
    mensagem.textContent =
      "Editando evolução clínica existente. Ao salvar, o registro será atualizado, não duplicado.";
  }

  document.getElementById("prontuarioSubjetivo")?.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}

function cancelarEdicaoEvolucao(limparCampos) {
  evolucaoEditandoId = null;

  if (limparCampos) limparCamposSOAP();

  const botaoSalvar = document.querySelector(
    '#prontuario button[onclick="salvarProntuario()"]'
  );

  if (botaoSalvar) botaoSalvar.textContent = "Salvar prontuário";

  const botaoCancelar = document.getElementById("cancelarEdicaoSOAP");
  if (botaoCancelar) botaoCancelar.hidden = true;

  if (limparCampos) {
    const mensagem = document.getElementById("prontuarioMensagem");
    if (mensagem) mensagem.textContent = "Edição da evolução cancelada.";
  }
}

// ==========================================
// SALVAR PRONTUÁRIO
// ==========================================

async function salvarProntuario() {
  const select = document.getElementById("prontuarioPaciente");
  const mensagem = document.getElementById("prontuarioMensagem");
  const botao = document.querySelector('#prontuario button[onclick="salvarProntuario()"]');

  const pacienteId = select ? select.value : "";

  if (!pacienteId) {
    alert("Selecione um paciente antes de salvar.");
    return;
  }

  const pacienteSelecionado = pacientes.find(
    p => Number(p.id) === Number(pacienteId)
  );

  if (pacienteSelecionado?.ativo === false) {
    alert("Este paciente está inativo. Reative o cadastro antes de registrar novas informações.");
    return;
  }

  const dadosProntuario = {
    paciente_id: Number(pacienteId),
    anamnese: obterValor("prontuarioAnamnese") || null,
    avaliacao: obterValor("prontuarioAvaliacao") || null,
    plano_tratamento: obterValor("prontuarioPlano") || null,
    reavaliacao: obterValor("prontuarioReavaliacao") || null,
    alta: obterValor("prontuarioAlta") || null
  };

  const dadosSOAP = {
    paciente_id: Number(pacienteId),
    subjetivo: obterValor("prontuarioSubjetivo") || null,
    objetivo: obterValor("prontuarioObjetivo") || null,
    avaliacao: obterValor("prontuarioAvaliacaoSOAP") || null,
    plano: obterValor("prontuarioConduta") || null
  };

  const estavaEditandoEvolucao = evolucaoEditandoId !== null;

  const temSOAP = Object.values(dadosSOAP)
    .some((valor, indice) => indice > 0 && valor !== null);

  configurarBotaoCancelarEdicaoSOAP();

  if (estavaEditandoEvolucao && !temSOAP) {
    alert("Preencha pelo menos um campo da evolução antes de atualizar.");
    return;
  }

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Salvando...";
  }

  if (mensagem) mensagem.textContent = "Salvando prontuário...";

  try {
    let resultadoPrincipal;

    if (prontuarioAtual?.id) {
      resultadoPrincipal = await db
        .from("prontuarios")
        .update(dadosProntuario)
        .eq("id", prontuarioAtual.id);
    } else {
      resultadoPrincipal = await db
        .from("prontuarios")
        .insert(dadosProntuario);
    }

    if (resultadoPrincipal.error) throw resultadoPrincipal.error;

    if (evolucaoEditandoId !== null) {
      const resultadoSOAP = await db
        .from("evolucoes_clinicas")
        .update(dadosSOAP)
        .eq("id", evolucaoEditandoId);

      if (resultadoSOAP.error) {
        throw new Error(
          "O prontuário principal foi salvo, mas a evolução não foi atualizada: " +
          resultadoSOAP.error.message
        );
      }

      cancelarEdicaoEvolucao(true);

    } else if (temSOAP) {
      const resultadoSOAP = await db
        .from("evolucoes_clinicas")
        .insert(dadosSOAP);

      if (resultadoSOAP.error) {
        throw new Error(
          "Os dados principais foram salvos, mas a evolução SOAP não foi registrada: " +
          resultadoSOAP.error.message
        );
      }

      limparCamposSOAP();
    }

    await carregarProntuarioPaciente();
    await carregarListaProntuarios();

    if (mensagem) {
      mensagem.textContent = estavaEditandoEvolucao
        ? "Evolução clínica atualizada com sucesso."
        : temSOAP
          ? "Prontuário e evolução clínica salvos com sucesso."
          : "Prontuário salvo com sucesso.";
    }

    alert(estavaEditandoEvolucao
      ? "Evolução clínica atualizada com sucesso!"
      : temSOAP
        ? "Prontuário e evolução clínica salvos com sucesso!"
        : "Prontuário salvo com sucesso!");

  } catch (erro) {
    console.error("Erro ao salvar prontuário:", erro);

    if (mensagem) {
      mensagem.textContent = "Erro ao salvar: " + erro.message;
    }

    alert("Não foi possível salvar o prontuário.\n\n" + erro.message);

  } finally {
    if (botao) {
      botao.disabled = false;

      botao.textContent = evolucaoEditandoId !== null
        ? "Atualizar evolução"
        : "Salvar prontuário";
    }

    const botaoCancelar = document.getElementById("cancelarEdicaoSOAP");

    if (botaoCancelar) {
      botaoCancelar.hidden = evolucaoEditandoId === null;
    }
  }
}

// ==========================================
// IMPRIMIR PRONTUÁRIO
// ==========================================

function imprimirProntuario() {
  const select = document.getElementById("prontuarioPaciente");
  const pacienteId = select ? select.value : "";

  if (!pacienteId) {
    alert("Selecione um paciente antes de imprimir.");
    return;
  }

  const paciente = pacientes.find(p => Number(p.id) === Number(pacienteId));

  if (!paciente) {
    alert("Paciente não encontrado.");
    return;
  }

  const campos = [
    ["Anamnese", obterValor("prontuarioAnamnese")],
    ["Avaliação", obterValor("prontuarioAvaliacao")],
    ["Plano de tratamento", obterValor("prontuarioPlano")],
    ["Reavaliação", obterValor("prontuarioReavaliacao")],
    ["Alta", obterValor("prontuarioAlta")]
  ];

  const secoes = campos.map(campo => `
    <section>
      <h3>${esc(campo[0])}</h3>
      <p>${esc(campo[1] || "Não preenchido").replace(/\n/g, "<br>")}</p>
    </section>
  `).join("");

  const historico = evolucoesAtuais.map(evolucao => `
    <section>
      <h3>Evolução — ${esc(formatarDataHora(evolucao.data_atendimento))}</h3>
      <p><strong>Subjetivo:</strong> ${esc(evolucao.subjetivo || "—").replace(/\n/g, "<br>")}</p>
      <p><strong>Objetivo:</strong> ${esc(evolucao.objetivo || "—").replace(/\n/g, "<br>")}</p>
      <p><strong>Avaliação:</strong> ${esc(evolucao.avaliacao || "—").replace(/\n/g, "<br>")}</p>
      <p><strong>Plano / Conduta:</strong> ${esc(evolucao.plano || "—").replace(/\n/g, "<br>")}</p>
    </section>
  `).join("");

  const janela = window.open("", "_blank");

  if (!janela) {
    alert("O navegador bloqueou a janela de impressão. Permita pop-ups para este site.");
    return;
  }

  janela.document.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Prontuário Clínico</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          color: #222;
          margin: 35px;
          line-height: 1.5;
        }
        h1 {
          color: #004f49;
          border-bottom: 2px solid #004f49;
          padding-bottom: 10px;
        }
        h2 { margin-top: 28px; color: #004f49; }
        h3 { margin-bottom: 8px; color: #333; }
        section {
          border-bottom: 1px solid #ddd;
          padding: 10px 0;
          page-break-inside: avoid;
        }
        p {
          white-space: normal;
          overflow-wrap: anywhere;
        }
        @media print {
          body { margin: 15mm; }
        }
      </style>
    </head>
    <body>
      <h1>Prontuário Clínico</h1>
      <h2>${esc(paciente.nome)}</h2>
      <p><strong>Telefone:</strong> ${esc(paciente.telefone || "—")}</p>
      <p><strong>E-mail:</strong> ${esc(paciente.email || "—")}</p>
      <p><strong>Data de nascimento:</strong> ${esc(paciente.data_nascimento ? formatarData(paciente.data_nascimento) : "—")}</p>

      <h2>Dados clínicos</h2>
      ${secoes}

      <h2>Histórico de evoluções SOAP</h2>
      ${historico || "<p>Nenhuma evolução registrada.</p>"}

      <script>
        window.onload = function() {
          window.print();
        };
      <\/script>
    </body>
    </html>
  `);

  janela.document.close();
}

// ==========================================
// COLABORADORES
// ==========================================

async function carregarColaboradores() {
  if (!isAdmin) return;

  const tbody = document.querySelector("#colaboradoresTable tbody");
  const vazio = document.getElementById("colaboradoresEmpty");

  if (!tbody || !vazio) return;

  const { data, error } = await db
    .from("colaboradores")
    .select("*")
    .order("nome");

  if (error) {
    console.error("Erro ao carregar colaboradores:", error);
    mostrarMensagemColaborador("Não foi possível carregar os colaboradores: " + error.message);
    return;
  }

  colaboradores = data || [];
  tbody.innerHTML = "";

  colaboradores.forEach(function(colaborador) {
    const linha = document.createElement("tr");

    const nome = document.createElement("td");
    nome.textContent = colaborador.nome;

    const email = document.createElement("td");
    email.textContent = colaborador.email;

    const acesso = document.createElement("td");
    acesso.textContent = colaborador.ativo ? "Ativo" : "Desativado";

    const acao = document.createElement("td");
    const botao = document.createElement("button");

    botao.type = "button";
    botao.textContent = colaborador.ativo ? "Desativar" : "Ativar";
    botao.className = "btn";

    botao.addEventListener("click", function() {
      alterarStatusColaborador(colaborador.id, !colaborador.ativo);
    });

    acao.appendChild(botao);
    linha.append(nome, email, acesso, acao);
    tbody.appendChild(linha);
  });

  vazio.hidden = colaboradores.length > 0;
}

function mostrarMensagemColaborador(mensagem) {
  const elemento = document.getElementById("colaboradorMensagem");
  if (elemento) elemento.textContent = mensagem;
}

const botaoCadastrarColaborador = document.getElementById("cadastrarColaborador");

if (botaoCadastrarColaborador) {
  botaoCadastrarColaborador.addEventListener("click", cadastrarColaborador);
}

async function cadastrarColaborador() {
  if (!isAdmin) {
    alert("Somente o administrador pode cadastrar colaboradores.");
    return;
  }

  const nome = document.getElementById("colaboradorNome").value.trim();
  const email = document.getElementById("colaboradorEmail").value.trim().toLowerCase();
  const userId = document.getElementById("colaboradorUserId").value.trim();

  if (!nome || !email || !userId) {
    mostrarMensagemColaborador("Preencha nome, e-mail e ID do usuário.");
    return;
  }

  const formatoUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!formatoUUID.test(userId)) {
    mostrarMensagemColaborador("O ID do usuário não parece ser um UUID válido.");
    return;
  }

  if (email === EMAIL_ADMIN.toLowerCase()) {
    mostrarMensagemColaborador("Esse e-mail já pertence ao administrador.");
    return;
  }

  const botao = document.getElementById("cadastrarColaborador");
  botao.disabled = true;
  botao.textContent = "Cadastrando...";

  try {
    const { error } = await db
      .from("colaboradores")
      .insert({
        user_id: userId,
        nome: nome,
        email: email,
        ativo: true
      });

    if (error) throw error;

    document.getElementById("colaboradorNome").value = "";
    document.getElementById("colaboradorEmail").value = "";
    document.getElementById("colaboradorUserId").value = "";

    mostrarMensagemColaborador("Colaborador cadastrado e autorizado com sucesso!");
    await carregarColaboradores();

  } catch (erro) {
    console.error("Erro ao cadastrar colaborador:", erro);

    mostrarMensagemColaborador(
      "Não foi possível cadastrar. Confira se a conta já existe no Supabase e se o ID está correto. " +
      erro.message
    );

  } finally {
    botao.disabled = false;
    botao.textContent = "Cadastrar colaborador";
  }
}

async function alterarStatusColaborador(id, novoStatus) {
  if (!isAdmin) {
    alert("Somente o administrador pode alterar colaboradores.");
    return;
  }

  const acao = novoStatus ? "reativar" : "desativar";

  if (!confirm("Deseja realmente " + acao + " o acesso deste colaborador?")) {
    return;
  }

  const { error } = await db
    .from("colaboradores")
    .update({ ativo: novoStatus })
    .eq("id", id);

  if (error) {
    console.error("Erro ao alterar colaborador:", error);
    alert("Não foi possível alterar o acesso: " + error.message);
    return;
  }

  mostrarMensagemColaborador(
    novoStatus
      ? "Acesso do colaborador reativado."
      : "Acesso do colaborador desativado."
  );

  await carregarColaboradores();
}

// ==========================================
// DATAS
// ==========================================

function dataHoje() {
  const agora = new Date();

  return agora.getFullYear() + "-" +
    String(agora.getMonth() + 1).padStart(2, "0") + "-" +
    String(agora.getDate()).padStart(2, "0");
}

function formatarData(data) {
  if (!data) return "—";

  const valor = String(data).slice(0, 10);
  const partes = valor.split("-");

  if (partes.length !== 3) return valor;

  return partes[2] + "/" + partes[1] + "/" + partes[0];
}

function formatarDataHora(data) {
  if (!data) return "—";

  return new Date(data).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  });
}

// ==========================================
// CAMPOS DOS FORMULÁRIOS
// ==========================================

function campo(nome, tipo = "text", obrigatorio = false) {
  return `
    <div class="field">
      <label>${esc(nome)}</label>
      <input name="${esc(nome)}" type="${tipo}" ${obrigatorio ? "required" : ""}>
    </div>
  `;
}

function campoSelect(nome, opcoes, obrigatorio = false) {
  return `
    <div class="field">
      <label>${esc(nome)}</label>
      <select name="${esc(nome)}" ${obrigatorio ? "required" : ""}>
        <option value="">Selecione</option>
        ${opcoes.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join("")}
      </select>
    </div>
  `;
}

function campoPessoa(modalidade) {
  const lista = modalidade === "Fisioterapia"
    ? pacientes.filter(p => p.ativo !== false)
    : alunos.filter(a => a.ativo !== false);

  return `
    <div class="field full">
      <label>${modalidade === "Fisioterapia" ? "Paciente" : "Aluno"}</label>
      <select name="pessoa_id" required>
        <option value="">Selecione</option>
        ${lista.map(p => `<option value="${esc(p.id)}">${esc(p.nome)}</option>`).join("")}
      </select>
    </div>
  `;
}

// ==========================================
// CAMPO DE CLIENTE PARA RECEITAS
// ==========================================

function atualizarCampoClienteFinanceiro() {
  const modalidade = document.querySelector('#fields [name="modalidade"]')?.value;
  const tipo = document.querySelector('#fields [name="tipo"]')?.value;
  const area = document.getElementById("financePessoaField");

  if (!area) return;

  area.innerHTML = "";

  if (tipo !== "Receita") return;

  if (modalidade === "Geral") {
    area.innerHTML = `
      <div class="field full">
        <label>Cliente</label>
        <p style="color:#74838b;margin:4px 0;">
          Receita geral sem vínculo com paciente ou aluno.
        </p>
      </div>
    `;
    return;
  }

  if (!modalidade) {
    area.innerHTML = `
      <div class="field full">
        <label>Selecione primeiro a modalidade</label>
      </div>
    `;
    return;
  }

  const lista = modalidade === "Fisioterapia"
    ? pacientes.filter(p => p.ativo !== false)
    : alunos.filter(a => a.ativo !== false);

  const rotulo = modalidade === "Fisioterapia" ? "Paciente" : "Aluno";

  area.innerHTML = `
    <div class="field full">
      <label>${rotulo} que realizou o pagamento</label>
      <select name="pessoa_id" required>
        <option value="">Selecione ${rotulo.toLowerCase()}</option>
        ${lista.map(p => `<option value="${esc(p.id)}">${esc(p.nome)}</option>`).join("")}
      </select>
    </div>
  `;
}

// ==========================================
// ABRIR FORMULÁRIOS
// ==========================================

function openForm(tipo) {
  if (tipo === "finance" && !isAdmin) {
    alert("Você não tem permissão para acessar o Financeiro.");
    return;
  }

  tipoAtual = tipo;

  const campos = document.getElementById("fields");
  const titulo = document.getElementById("formtitle");

  campos.innerHTML = "";

  if (tipo === "patient") {
    titulo.textContent = pacienteEditandoId
      ? "Editar paciente"
      : "Novo paciente de Fisioterapia";

    campos.innerHTML =
      campo("nome", "text", true) +
      campo("cpf") +
      campo("telefone", "tel") +
      campo("data_nascimento", "date") +
      campo("email", "email") +
      campo("endereco") +
      campoSelect("tipo_atendimento", ["Individual", "Domiciliar", "Outro"]) +
      `<div class="field full"><label>Observações</label><input name="observacoes"></div>`;
  }

  if (tipo === "student") {
    titulo.textContent = "Novo aluno de Pilates";

    campos.innerHTML =
      campo("nome", "text", true) +
      campo("telefone", "tel") +
      campo("email", "email") +
      campo("data_nascimento", "date") +
      campo("plano") +
      campo("turma") +
      `<div class="field full"><label>Observações</label><input name="observacoes"></div>`;
  }

  if (tipo === "appointment") {
    titulo.textContent = agendamentoEditandoId
      ? "Editar agendamento"
      : "Novo agendamento";

    campos.innerHTML =
      campoSelect("modalidade", ["Fisioterapia", "Pilates"], true) +
      `<div class="field full" id="personField">
        <label>Selecione primeiro a modalidade</label>
        <select disabled><option>Selecione a modalidade acima</option></select>
      </div>` +
      campo("data", "date", true) +
      campo("hora", "time", true) +
      campo("profissional") +
      campoSelect("status", ["Agendado", "Confirmado", "Concluído", "Cancelado"]) +
      campo("recorrencia") +
      `<div class="field full"><label>Observações</label><input name="observacoes"></div>`;

    campos.querySelector('[name="modalidade"]').addEventListener("change", function() {
      atualizarCampoPessoa(this.value);
    });
  }

  if (tipo === "finance") {
    titulo.textContent = "Novo lançamento financeiro";

    campos.innerHTML =
      campo("descricao", "text", true) +
      campoSelect("modalidade", ["Fisioterapia", "Pilates", "Geral"], true) +
      campoSelect("tipo", ["Receita", "Despesa"], true) +
      `<div id="financePessoaField" class="field full"></div>` +
      campo("valor", "number", true) +
      campo("data_lancamento", "date") +
      campo("vencimento", "date") +
      campoSelect("status", ["Pendente", "Pago", "Atrasado", "Cancelado"]);

    campos.querySelector('[name="modalidade"]').addEventListener("change", atualizarCampoClienteFinanceiro);
    campos.querySelector('[name="tipo"]').addEventListener("change", atualizarCampoClienteFinanceiro);
  }

  if (tipo === "attendance_fisio") {
    titulo.textContent = "Frequência da Fisioterapia";

    campos.innerHTML =
      campoPessoa("Fisioterapia") +
      campo("data_atendimento", "date", true) +
      campoSelect("status", ["Presente", "Falta", "Falta justificada"], true) +
      `<div class="field full"><label>Observações</label><input name="observacoes"></div>`;

    campos.querySelector('[name="data_atendimento"]').value = dataHoje();
  }

  if (tipo === "attendance_pilates") {
    titulo.textContent = "Frequência do Pilates";

    campos.innerHTML =
      campoPessoa("Pilates") +
      campo("data_atendimento", "date", true) +
      campoSelect("status", [
        "Presente",
        "Falta",
        "Falta justificada",
        "Reposição pendente",
        "Reposição realizada"
      ], true) +
      `<div class="field full"><label>Observações</label><input name="observacoes"></div>`;

    campos.querySelector('[name="data_atendimento"]').value = dataHoje();
  }

  document.getElementById("formback").classList.add("show");
}

function closeForm() {
  document.getElementById("formback").classList.remove("show");
  document.getElementById("theform").reset();

  tipoAtual = "";
  agendamentoEditandoId = null;
  pacienteEditandoId = null;
}

// ==========================================
// SALVAR FORMULÁRIOS
// ==========================================

document.getElementById("theform").addEventListener("submit", salvarFormulario);

async function salvarFormulario(event) {
  event.preventDefault();

  if (tipoAtual === "finance" && !isAdmin) {
    alert("Você não tem permissão para registrar lançamentos financeiros.");
    closeForm();
    return;
  }

  const dados = Object.fromEntries(new FormData(event.target).entries());
  const botao = event.target.querySelector('button[type="submit"]');

  botao.disabled = true;
  botao.textContent = "Salvando...";

  try {
    let resultado;

    if (tipoAtual === "patient") {
      const dadosPaciente = {
        nome: dados.nome,
        cpf: dados.cpf || null,
        telefone: dados.telefone || null,
        data_nascimento: dados.data_nascimento || null,
        email: dados.email || null,
        endereco: dados.endereco || null,
        tipo_atendimento: dados.tipo_atendimento || null,
        observacoes: dados.observacoes || null
      };

      if (pacienteEditandoId !== null) {
        resultado = await db
          .from("pacientes_fisioterapia")
          .update(dadosPaciente)
          .eq("id", pacienteEditandoId);
      } else {
        resultado = await db
          .from("pacientes_fisioterapia")
          .insert({ ...dadosPaciente, ativo: true });
      }
    }

    if (tipoAtual === "student") {
      resultado = await db.from("alunos_pilates").insert({
        nome: dados.nome,
        telefone: dados.telefone || null,
        email: dados.email || null,
        data_nascimento: dados.data_nascimento || null,
        plano: dados.plano || null,
        turma: dados.turma || null,
        observacoes: dados.observacoes || null,
        ativo: true
      });
    }

    if (tipoAtual === "appointment") {
      if (!dados.modalidade || !dados.pessoa_id || !dados.data || !dados.hora) {
        throw new Error("Preencha modalidade, pessoa, data e horário.");
      }

      const pessoaSelecionada = dados.modalidade === "Fisioterapia"
        ? pacientes.find(p => Number(p.id) === Number(dados.pessoa_id))
        : alunos.find(a => Number(a.id) === Number(dados.pessoa_id));

      if (pessoaSelecionada?.ativo === false) {
        throw new Error("Não é possível criar um agendamento para uma pessoa inativa.");
      }

      const dataHora = new Date(
        dados.data + "T" + dados.hora + ":00"
      ).toISOString();

      const registro = {
        modalidade: dados.modalidade,
        paciente_id: dados.modalidade === "Fisioterapia" ? Number(dados.pessoa_id) : null,
        aluno_id: dados.modalidade === "Pilates" ? Number(dados.pessoa_id) : null,
        data_hora: dataHora,
        profissional: dados.profissional || null,
        recorrencia: dados.recorrencia || null,
        observacoes: dados.observacoes || null,
        status: dados.status || "Agendado"
      };

      if (agendamentoEditandoId !== null) {
        resultado = await db
          .from("agendamentos")
          .update(registro)
          .eq("id", agendamentoEditandoId);
      } else {
        resultado = await db.from("agendamentos").insert(registro);
      }
    }

    if (tipoAtual === "finance") {
      if (!dados.descricao || !dados.modalidade || !dados.tipo) {
        throw new Error("Preencha a descrição, modalidade e tipo do lançamento.");
      }

      if (!Number.isFinite(Number(dados.valor)) || Number(dados.valor) <= 0) {
        throw new Error("Informe um valor válido maior que zero.");
      }

      let pacienteId = null;
      let alunoId = null;

      if (dados.tipo === "Receita" && dados.modalidade === "Fisioterapia") {
        if (!dados.pessoa_id) {
          throw new Error("Selecione o paciente que realizou o pagamento.");
        }

        const paciente = pacientes.find(
          p => Number(p.id) === Number(dados.pessoa_id)
        );

        if (!paciente) {
          throw new Error("O paciente selecionado não foi encontrado.");
        }

        pacienteId = Number(dados.pessoa_id);
      }

      if (dados.tipo === "Receita" && dados.modalidade === "Pilates") {
        if (!dados.pessoa_id) {
          throw new Error("Selecione o aluno que realizou o pagamento.");
        }

        const aluno = alunos.find(
          a => Number(a.id) === Number(dados.pessoa_id)
        );

        if (!aluno) {
          throw new Error("O aluno selecionado não foi encontrado.");
        }

        alunoId = Number(dados.pessoa_id);
      }

      resultado = await db.from("lancamentos_financeiros").insert({
        descricao: dados.descricao,
        modalidade: dados.modalidade,
        tipo: dados.tipo,
        valor: Number(dados.valor),
        data_lancamento: dados.data_lancamento || null,
        vencimento: dados.vencimento || null,
        status: dados.status || "Pendente",
        paciente_id: pacienteId,
        aluno_id: alunoId
      });
    }

    if (tipoAtual === "attendance_fisio") {
      const pacienteSelecionado = pacientes.find(
        p => Number(p.id) === Number(dados.pessoa_id)
      );

      if (pacienteSelecionado?.ativo === false) {
        throw new Error("Não é possível registrar frequência para um paciente inativo.");
      }

      resultado = await db.from("controle_presencas").insert({
        modalidade: "Fisioterapia",
        paciente_id: Number(dados.pessoa_id),
        aluno_id: null,
        data_atendimento: dados.data_atendimento,
        status: dados.status,
        observacoes: dados.observacoes || null
      });
    }

    if (tipoAtual === "attendance_pilates") {
      resultado = await db.from("controle_presencas").insert({
        modalidade: "Pilates",
        paciente_id: null,
        aluno_id: Number(dados.pessoa_id),
        data_atendimento: dados.data_atendimento,
        status: dados.status,
        observacoes: dados.observacoes || null
      });
    }

    if (resultado?.error) throw resultado.error;

    const mensagemSucesso =
      tipoAtual === "patient" && pacienteEditandoId !== null
        ? "Cadastro do paciente atualizado com sucesso!"
        : tipoAtual === "appointment" && agendamentoEditandoId !== null
          ? "Agendamento atualizado com sucesso!"
          : tipoAtual === "finance"
            ? "Lançamento financeiro salvo com sucesso!"
            : "Registro salvo com sucesso!";

    alert(mensagemSucesso);

    closeForm();
    await carregarTudo();

  } catch (erro) {
    console.error("Erro ao salvar:", erro);

    alert(
      "Não foi possível salvar o registro.\n\n" +
      (erro.message || "Verifique os campos e as permissões.")
    );

  } finally {
    botao.disabled = false;
    botao.textContent = "Salvar";
  }
}

// ==========================================
// PESQUISA
// ==========================================

function filterTable(input, tabelaId) {
  const busca = input.value.toLowerCase();
  const linhas = document.querySelectorAll("#" + tabelaId + " tbody tr");

  linhas.forEach(function(linha) {
    linha.style.display = linha.textContent.toLowerCase().includes(busca) ? "" : "none";
  });
}

// ==========================================
// UTILITÁRIOS
// ==========================================

function esc(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, function(caractere) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[caractere];
  });
}

function mostrarErro(mensagem, erro) {
  console.error(mensagem, erro);
  alert(mensagem + "\nConfira sua conexão e as permissões do banco.");
}

// ==========================================
// ANEXOS DO HISTÓRICO — FISIOTERAPIA E PILATES
// ==========================================

const BUCKET_ANEXOS = "historico-clinico";
const LIMITE_ANEXO_BYTES = 10 * 1024 * 1024;

const TIPOS_ANEXO_PERMITIDOS = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];

function nomeSeguroArquivo(nome) {
  return String(nome || "arquivo")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120) || "arquivo";
}

function formatarTamanhoArquivo(bytes) {
  const valor = Number(bytes) || 0;

  return valor < 1024 * 1024
    ? Math.max(1, Math.round(valor / 1024)) + " KB"
    : (valor / (1024 * 1024)).toFixed(1) + " MB";
}

async function carregarAnexosHistorico(modalidade, pessoaId, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.replaceChildren();

  if (!pessoaId) {
    container.classList.add("empty");
    container.textContent = modalidade === "Fisioterapia"
      ? "Selecione um paciente para consultar os anexos."
      : "Selecione um aluno para consultar os anexos.";
    return;
  }

  container.classList.remove("empty");
  container.textContent = "Carregando arquivos...";

  try {
    const { data, error } = await db
      .from("anexos_historico")
      .select("id, modalidade, pessoa_id, nome_arquivo, caminho_arquivo, tipo_mime, tamanho_bytes, created_at")
      .eq("modalidade", modalidade)
      .eq("pessoa_id", String(pessoaId))
      .order("created_at", { ascending: false });

    if (error) throw error;

    container.replaceChildren();

    if (!data || !data.length) {
      container.classList.add("empty");
      container.textContent = "Nenhum arquivo anexado para esta pessoa.";
      return;
    }

    data.forEach(function(anexo) {
      const linha = document.createElement("div");
      linha.className = "attachment-item";

      const detalhes = document.createElement("div");
      detalhes.className = "attachment-details";

      const nome = document.createElement("strong");
      nome.textContent = anexo.nome_arquivo || "Arquivo";

      const meta = document.createElement("small");
      meta.textContent =
        formatarDataHora(anexo.created_at) +
        " • " +
        formatarTamanhoArquivo(anexo.tamanho_bytes);

      detalhes.append(nome, meta);

      const abrir = document.createElement("button");
      abrir.type = "button";
      abrir.className = "btn secondary";
      abrir.textContent = "Visualizar / baixar";

      abrir.addEventListener("click", async function() {
        abrir.disabled = true;
        abrir.textContent = "Abrindo...";

        try {
          const { data: linkData, error: linkError } = await db.storage
            .from(BUCKET_ANEXOS)
            .createSignedUrl(anexo.caminho_arquivo, 60);

          if (linkError) throw linkError;

          window.open(linkData.signedUrl, "_blank", "noopener,noreferrer");

        } catch (erro) {
          console.error("Erro ao abrir anexo:", erro);
          alert("Não foi possível abrir o arquivo: " + erro.message);

        } finally {
          abrir.disabled = false;
          abrir.textContent = "Visualizar / baixar";
        }
      });

      linha.append(detalhes, abrir);
      container.appendChild(linha);
    });

  } catch (erro) {
    console.error("Erro ao carregar anexos:", erro);
    container.classList.add("empty");
    container.textContent = "Não foi possível carregar os anexos: " + erro.message;
  }
}

async function enviarAnexosSelecionados(modalidade, seletorId, inputId, containerId) {
  const seletor = document.getElementById(seletorId);
  const input = document.getElementById(inputId);
  const pessoaId = seletor?.value;
  const arquivos = Array.from(input?.files || []);

  if (!usuarioAtual) {
    alert("Sua sessão expirou. Entre novamente no sistema.");
    return;
  }

  if (!pessoaId) {
    alert(modalidade === "Fisioterapia"
      ? "Selecione um paciente primeiro."
      : "Selecione um aluno primeiro.");
    return;
  }

  if (!arquivos.length) {
    alert("Selecione pelo menos um arquivo.");
    return;
  }

  for (const arquivo of arquivos) {
    if (!TIPOS_ANEXO_PERMITIDOS.includes(arquivo.type)) {
      alert(
        "Formato não permitido: " + arquivo.name +
        "\nUse JPG, PNG, WEBP, PDF ou Word."
      );
      return;
    }

    if (arquivo.size > LIMITE_ANEXO_BYTES) {
      alert("O arquivo " + arquivo.name + " ultrapassa o limite de 10 MB.");
      return;
    }
  }

  const botao = document.querySelector('[onclick*="' + inputId + '"]');

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Enviando...";
  }

  try {
    for (const arquivo of arquivos) {
      const caminho =
        usuarioAtual.id + "/" +
        modalidade.toLowerCase() + "/" +
        String(pessoaId) + "/" +
        crypto.randomUUID() + "-" +
        nomeSeguroArquivo(arquivo.name);

      const { error: uploadError } = await db.storage
        .from(BUCKET_ANEXOS)
        .upload(caminho, arquivo, {
          contentType: arquivo.type,
          upsert: false
        });

      if (uploadError) throw uploadError;

      const { error: registroError } = await db
        .from("anexos_historico")
        .insert({
          modalidade: modalidade,
          pessoa_id: String(pessoaId),
          nome_arquivo: arquivo.name,
          caminho_arquivo: caminho,
          tipo_mime: arquivo.type,
          tamanho_bytes: arquivo.size,
          criado_por: usuarioAtual.id
        });

      if (registroError) throw registroError;
    }

    input.value = "";

    alert(
      arquivos.length === 1
        ? "Arquivo anexado com sucesso!"
        : arquivos.length + " arquivos anexados com sucesso!"
    );

    await carregarAnexosHistorico(modalidade, pessoaId, containerId);

  } catch (erro) {
    console.error("Erro ao enviar anexo:", erro);

    alert(
      "Não foi possível concluir o envio dos arquivos.\n\n" +
      erro.message
    );

    await carregarAnexosHistorico(modalidade, pessoaId, containerId);

  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = "Enviar arquivos";
    }
  }
}

// ==========================================
// ATUALIZAR ANEXOS AO TROCAR PACIENTE
// ==========================================

const seletorPacienteAnexos = document.getElementById("prontuarioPaciente");

if (seletorPacienteAnexos) {
  seletorPacienteAnexos.addEventListener("change", function() {
    carregarAnexosHistorico(
      "Fisioterapia",
      this.value,
      "listaAnexosFisio"
    );
  });
}

// ==========================================
// WHATSAPP — CONTATOS DE PACIENTES E ALUNOS
// ==========================================

function formatarTelefoneWhatsApp(telefone) {
  let numero = String(telefone || "").replace(/\D/g, "");

  if (!numero) return null;

  if (numero.startsWith("55")) {
    return numero;
  }

  return "55" + numero;
}

function renderizarContatosWhatsApp() {
  const pagina = document.getElementById("comunicacao");
  if (!pagina) return;

  let area = document.getElementById("listaContatosWhatsApp");

  if (!area) {
    area = document.createElement("section");
    area.id = "listaContatosWhatsApp";
    area.style.marginTop = "20px";
    pagina.appendChild(area);
  }

  const contatos = [
    ...pacientes.map(pessoa => ({
      id: pessoa.id,
      nome: pessoa.nome,
      telefone: pessoa.telefone,
      modalidade: "Fisioterapia",
      ativo: pessoa.ativo
    })),

    ...alunos.map(pessoa => ({
      id: pessoa.id,
      nome: pessoa.nome,
      telefone: pessoa.telefone,
      modalidade: "Pilates",
      ativo: pessoa.ativo
    }))
  ].sort((a, b) =>
    String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR")
  );

  area.innerHTML = `
    <div class="card" style="padding:20px;">
      <h2 style="margin-top:0;">WhatsApp dos pacientes e alunos</h2>
      <p style="color:#74838b;">
        Pesquise um contato pelo nome ou telefone e abra uma conversa diretamente com essa pessoa.
      </p>

      <div style="margin:16px 0;max-width:520px;">
        <input
          id="buscaContatosWhatsApp"
          type="search"
          placeholder="🔎 Pesquisar nome ou telefone..."
          aria-label="Pesquisar contatos do WhatsApp"
          style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #cbd5d1;border-radius:8px;font-size:15px;"
        >
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
        <button type="button" class="btn" data-filtro-whatsapp="Todos">Todos</button>
        <button type="button" class="btn secondary" data-filtro-whatsapp="Fisioterapia">Fisioterapia</button>
        <button type="button" class="btn secondary" data-filtro-whatsapp="Pilates">Pilates</button>
      </div>

      <div id="resultadoContatosWhatsApp"></div>
      <p id="mensagemContatosWhatsApp" style="color:#74838b;font-size:13px;margin-top:12px;"></p>
    </div>
  `;

  const busca = document.getElementById("buscaContatosWhatsApp");
  const resultado = document.getElementById("resultadoContatosWhatsApp");
  const mensagem = document.getElementById("mensagemContatosWhatsApp");

  let filtroAtual = "Todos";

  function desenharContatos() {
    const termo = busca.value.trim().toLocaleLowerCase("pt-BR");

    const filtrados = contatos.filter(contato => {
      const nome = String(contato.nome || "").toLocaleLowerCase("pt-BR");
      const telefone = String(contato.telefone || "").toLowerCase();

      const correspondeBusca =
        nome.includes(termo) || telefone.includes(termo);

      const correspondeFiltro =
        filtroAtual === "Todos" || contato.modalidade === filtroAtual;

      return correspondeBusca && correspondeFiltro;
    });

    resultado.innerHTML = "";

    if (!filtrados.length) {
      resultado.textContent = "Nenhum contato encontrado.";
      mensagem.textContent = "";
      return;
    }

    filtrados.forEach(contato => {
      const linha = document.createElement("div");

      linha.style.display = "flex";
      linha.style.justifyContent = "space-between";
      linha.style.alignItems = "center";
      linha.style.flexWrap = "wrap";
      linha.style.gap = "12px";
      linha.style.padding = "13px 0";
      linha.style.borderBottom = "1px solid #e5ebed";

      const informacoes = document.createElement("div");

      const nome = document.createElement("strong");
      nome.textContent = contato.nome || "Sem nome";
      nome.style.display = "block";

      const detalhe = document.createElement("small");
      detalhe.textContent =
        (contato.telefone || "Telefone não cadastrado") +
        " • " + contato.modalidade +
        (contato.ativo === false ? " • Inativo" : "");

      detalhe.style.color = "#74838b";
      informacoes.append(nome, detalhe);

      const botao = document.createElement("button");
      botao.type = "button";
      botao.textContent = "Abrir WhatsApp";
      botao.className = "btn";
      botao.style.background = "#168b55";
      botao.style.color = "#fff";

      const numero = formatarTelefoneWhatsApp(contato.telefone);

      if (!numero || numero.length < 12 || numero.length > 13) {
        botao.disabled = true;
        botao.textContent = "Telefone inválido";
      } else {
        botao.addEventListener("click", function() {
          const mensagemInicial = "Olá, " + contato.nome + "! Tudo bem?";
          const url =
            "https://wa.me/" + numero +
            "?text=" + encodeURIComponent(mensagemInicial);

          window.open(url, "_blank", "noopener,noreferrer");
        });
      }

      linha.append(informacoes, botao);
      resultado.appendChild(linha);
    });

    mensagem.textContent = filtrados.length + " contato(s) encontrado(s).";
  }

  busca.addEventListener("input", desenharContatos);

  area.querySelectorAll("[data-filtro-whatsapp]").forEach(botao => {
    botao.addEventListener("click", function() {
      filtroAtual = this.dataset.filtroWhatsapp;

      area.querySelectorAll("[data-filtro-whatsapp]").forEach(item => {
        item.classList.remove("active");
      });

      this.classList.add("active");
      desenharContatos();
    });
  });

  area.querySelector('[data-filtro-whatsapp="Todos"]')?.classList.add("active");

  desenharContatos();
}

// ==========================================
// INICIAR SISTEMA
// ==========================================

verificarLogin();
// ==========================================
// EDITAR OBSERVAÇÕES DA FREQUÊNCIA
// ==========================================

async function editarObservacaoPresenca(id) {
  const registro = presencas.find(
    item => String(item.id) === String(id)
  );

  if (!registro) {
    alert("Registro de frequência não encontrado.");
    return;
  }

  const observacaoAtual = registro.observacoes || "";

  const novaObservacao = prompt(
    "Edite a observação desta frequência:",
    observacaoAtual
  );

  if (novaObservacao === null) return;

  try {
    const { error } = await db
      .from("controle_presencas")
      .update({
        observacoes: novaObservacao.trim() || null
      })
      .eq("id", id);

    if (error) throw error;

    await carregarPresencas();

    alert("Observação atualizada com sucesso!");

  } catch (erro) {
    console.error("Erro ao atualizar observação:", erro);

    alert(
      "Não foi possível atualizar a observação.\n\n" +
      erro.message
    );
  }
}

// ==========================================
// ADICIONAR BOTÕES NAS TABELAS DE FREQUÊNCIA
// ==========================================

function adicionarBotoesEditarObservacao() {
  const tabelas = [
    "attendanceFisioTable",
    "attendancePilatesTable"
  ];

  tabelas.forEach(function(tabelaId) {
    const tabela = document.getElementById(tabelaId);
    if (!tabela) return;

    const linhas = tabela.querySelectorAll("tbody tr");

    linhas.forEach(function(linha) {
      const celulas = linha.querySelectorAll("td");
      if (celulas.length < 4) return;

      const celulaObservacao = celulas[3];

      if (celulaObservacao.querySelector(".btn-editar-observacao")) {
        return;
      }

      const nomePessoa = celulas[0].textContent.trim();
      const dataRegistro = celulas[1].textContent.trim();
      const statusRegistro = celulas[2].textContent.trim();

      const modalidade = tabelaId === "attendanceFisioTable"
        ? "Fisioterapia"
        : "Pilates";

      const registro = presencas.find(function(item) {
        const pessoa = modalidade === "Fisioterapia"
          ? pacientes.find(p => String(p.id) === String(item.paciente_id))
          : alunos.find(a => String(a.id) === String(item.aluno_id));

        return (
          item.modalidade === modalidade &&
          pessoa &&
          pessoa.nome === nomePessoa &&
          formatarData(item.data_atendimento) === dataRegistro &&
          item.status === statusRegistro
        );
      });

      if (!registro) return;

      const botao = document.createElement("button");

      botao.type = "button";
      botao.className = "btn btn-editar-observacao";
      botao.textContent = "Editar observação";
      botao.style.marginTop = "6px";

      botao.addEventListener("click", function() {
        editarObservacaoPresenca(registro.id);
      });

      celulaObservacao.appendChild(document.createElement("br"));
      celulaObservacao.appendChild(botao);
    });
  });
}

// Atualiza as tabelas com os botões de edição.
const renderizarPresencasOriginal = renderizarPresencas;

renderizarPresencas = function() {
  renderizarPresencasOriginal();

  adicionarBotoesEditarObservacao();
};