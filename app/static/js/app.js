// Constantes do Mapa de Meses
const MESES_MAPA = {
    1: "Jan", 2: "Fev", 3: "Mar", 4: "Abr", 5: "Mai", 6: "Jun",
    7: "Jul", 8: "Ago", 9: "Set", 10: "Out", 11: "Nov", 12: "Dez"
};

const MAPA_REVERSO_MES = {
    "Jan": 1, "Fev": 2, "Mar": 3, "Abr": 4, "Mai": 5, "Jun": 6,
    "Jul": 7, "Ago": 8, "Set": 9, "Out": 10, "Nov": 11, "Dez": 12
};

const LISTA_MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

// // Estado Global da SPA
let anoAtivo = new Date().getFullYear();
let mesFiltrado = "Ano Completo";
let ocultarEfetivadosAtivo = true; // Por padrão, oculta itens já efetivados
let dadosPivotados = []; // Estrutura: [{ item, tipo, categoria, meses: {1: {valor, pago}, 2: ...} }]
let dadosPivotadosAnoAnterior = []; // Dados do ano anterior para comparativo
let apenasPagosDetalhe = true;
let tipoDetalheSelecionado = "Despesa";
let filtroTipoAtivo = "Todos";
let filtroCategoriaAtiva = "Todas";
let currentLoginUsername = "";
// Visão do card de resumo: "mes" (mês selecionado) ou "ano"
let cardTotalView = "mes";

// Elementos da Interface
const selectAno = document.getElementById("select-ano");
const selectMes = document.getElementById("select-mes");
const selectTipoDetalhe = document.getElementById("select-tipo-detalhe");
const checkApenasPagos = document.getElementById("check-apenas-pagos");

const authModal = document.getElementById("auth-modal");
const btnLogout = document.getElementById("btn-logout");
const btnThemeToggle = document.getElementById("btn-theme-toggle");

const btnAdicionarLinha = document.getElementById("btn-adicionar-linha");
const btnPropagar = document.getElementById("btn-propagar");
const btnSalvar = document.getElementById("btn-salvar");

const btnDownloadCsv = document.getElementById("btn-download-csv");
const btnUploadTrigger = document.getElementById("btn-upload-trigger");
const inputUploadCsv = document.getElementById("input-upload-csv");

const filterTipo = document.getElementById("filter-tipo");
const filterCategoria = document.getElementById("filter-categoria");
const checkOcultarEfetivados = document.getElementById("check-ocultar-efetivados");

const loadingOverlay = document.getElementById("loading-overlay");

// Inicialização movida para o final do arquivo (DOMContentLoaded unificado)

// Inicializa os selects de Ano e Event Listeners Básicos
function inicializarSeletores() {
    const anoAtual = new Date().getFullYear();
    const anoSeguinte = anoAtual + 1;
    selectAno.innerHTML = "";

    // Janela inicial de anos de forma decrescente (antes do fetch do BD)
    const anosOpcoes = [anoSeguinte, anoAtual];
    anosOpcoes.forEach(ano => {
        const option = document.createElement("option");
        option.value = ano;
        option.textContent = ano;
        if (ano === anoAtual) {
            option.selected = true;
            anoAtivo = ano;
        }
        selectAno.appendChild(option);
    });
}

function configurarEventListeners() {
    // Tema claro/escuro
    if (btnThemeToggle) {
        btnThemeToggle.addEventListener("click", alternarTema);
    }

    // Mudança de Filtros no Cabeçalho
    selectAno.addEventListener("change", (e) => {
        anoAtivo = parseInt(e.target.value);
        carregarDadosDoAno();
    });

    selectMes.addEventListener("change", (e) => {
        mesFiltrado = e.target.value;

        // Exibe ou esconde o botão de propagação conforme filtro de mês
        if (mesFiltrado === "Ano Completo") {
            btnPropagar.classList.add("hidden");
        } else {
            btnPropagar.classList.remove("hidden");
            btnPropagar.textContent = `✨ Preencher meses seguintes a ${mesFiltrado}`;
        }

        renderizarTabelas();
        atualizarMetricas();
        atualizarGraficos();
    });

    selectTipoDetalhe.addEventListener("change", (e) => {
        tipoDetalheSelecionado = e.target.value;
        atualizarGraficos();
    });

    checkApenasPagos.addEventListener("change", (e) => {
        apenasPagosDetalhe = e.target.checked;
        atualizarGraficos();
    });

    // Cálculo da média por tipo no gráfico de Evolução Mensal
    const selectMediaMensal = document.getElementById("select-media-mensal");
    if (selectMediaMensal) {
        selectMediaMensal.addEventListener("change", (e) => {
            tipoMediaMensal = e.target.value;
            atualizarGraficos();
        });
    }

    // Alternância Mês/Ano do card de resumo
    const switchCardTotal = document.getElementById("switch-card-total");
    if (switchCardTotal) {
        switchCardTotal.querySelectorAll(".period-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                cardTotalView = btn.dataset.view;
                switchCardTotal.querySelectorAll(".period-btn").forEach(b => {
                    b.classList.toggle("active", b === btn);
                });
                atualizarCardsTipos();
            });
        });
    }

    // Filtros Locais da Tabela (Tipo e Categoria)
    if (filterTipo) {
        filterTipo.addEventListener("change", (e) => {
            filtroTipoAtivo = e.target.value;
            renderizarTabelas();
        });
    }
    if (filterCategoria) {
        filterCategoria.addEventListener("change", (e) => {
            filtroCategoriaAtiva = e.target.value;
            renderizarTabelas();
        });
    }

    if (checkOcultarEfetivados) {
        checkOcultarEfetivados.addEventListener("change", (e) => {
            ocultarEfetivadosAtivo = e.target.checked;
            renderizarTabelas();
        });
    }

    // Ações de CSV
    if (btnDownloadCsv) {
        btnDownloadCsv.addEventListener("click", exportarCSV);
    }
    if (btnUploadTrigger && inputUploadCsv) {
        btnUploadTrigger.addEventListener("click", () => inputUploadCsv.click());
        inputUploadCsv.addEventListener("change", (e) => {
            if (e.target.files && e.target.files[0]) {
                importarCSV(e.target.files[0]);
            }
        });
    }

    // Ações de Botões
    btnAdicionarLinha.addEventListener("click", adicionarLinha);
    btnPropagar.addEventListener("click", propagarValores);
    btnSalvar.addEventListener("click", salvarDadosServidor);

    // Configuração do Modal de Autenticação - Eventos das Telas
    document.getElementById("btn-login-next").addEventListener("click", realizarLoginStep1);
    document.getElementById("login-password").addEventListener("keydown", (e) => {
        if (e.key === "Enter") realizarLoginStep1();
    });
    document.getElementById("login-username").addEventListener("keydown", (e) => {
        if (e.key === "Enter") realizarLoginStep1();
    });

    document.getElementById("btn-login-submit").addEventListener("click", realizarLoginStep2);
    document.getElementById("login-otp").addEventListener("keydown", (e) => {
        if (e.key === "Enter") realizarLoginStep2();
    });

    document.getElementById("btn-register-submit").addEventListener("click", realizarCadastro);
    document.getElementById("register-password").addEventListener("keydown", (e) => {
        if (e.key === "Enter") realizarCadastro();
    });
    document.getElementById("register-password-confirm").addEventListener("keydown", (e) => {
        if (e.key === "Enter") realizarCadastro();
    });

    document.getElementById("btn-setup-2fa-done").addEventListener("click", () => {
        showAuthScreen("auth-login-step1");
    });

    document.getElementById("btn-reset-submit").addEventListener("click", realizarRedefinicaoSenha);
    document.getElementById("reset-new-password").addEventListener("keydown", (e) => {
        if (e.key === "Enter") realizarRedefinicaoSenha();
    });
    document.getElementById("reset-new-password-confirm").addEventListener("keydown", (e) => {
        if (e.key === "Enter") realizarRedefinicaoSenha();
    });

    // Só libera o envio quando a senha e a confirmação coincidem
    configurarConfirmacaoSenha("register-password", "register-password-confirm", "btn-register-submit");
    configurarConfirmacaoSenha("reset-new-password", "reset-new-password-confirm", "btn-reset-submit");

    // Links de navegação dentro do modal
    document.getElementById("link-go-register").addEventListener("click", (e) => {
        e.preventDefault();
        showAuthScreen("auth-register");
    });
    document.getElementById("link-go-reset").addEventListener("click", (e) => {
        e.preventDefault();
        showAuthScreen("auth-reset-password");
    });
    document.getElementById("link-back-to-step1").addEventListener("click", (e) => {
        e.preventDefault();
        showAuthScreen("auth-login-step1");
    });
    document.getElementById("link-register-back").addEventListener("click", (e) => {
        e.preventDefault();
        showAuthScreen("auth-login-step1");
    });
    document.getElementById("link-reset-back").addEventListener("click", (e) => {
        e.preventDefault();
        showAuthScreen("auth-login-step1");
    });

    btnLogout.addEventListener("click", realizarLogout);

    // Botão Gerenciar Categorias no subtítulo do Controle Financeiro
    const btnRedirect = document.getElementById("btn-settings-redirect");
    if (btnRedirect) {
        btnRedirect.addEventListener("click", () => {
            ativarAba('tab-configuracoes');
        });
    }

    // Botão Voltar na seção Gerenciar Categorias
    const btnVoltarSettings = document.getElementById("btn-settings-voltar");
    if (btnVoltarSettings) {
        btnVoltarSettings.addEventListener("click", () => {
            ativarAba('tab-editar');
        });
    }

    // Botão Gerenciar Carteira no subtítulo da Carteira
    const btnCarteiraRedirect = document.getElementById("btn-carteira-gerenciar-redirect");
    if (btnCarteiraRedirect) {
        btnCarteiraRedirect.addEventListener("click", () => {
            ativarAba('tab-carteira-gerenciar');
        });
    }

    // Botão Voltar para Carteira (no gerenciamento)
    const btnVoltarCarteira = document.getElementById("btn-carteira-gerenciar-voltar");
    if (btnVoltarCarteira) {
        btnVoltarCarteira.addEventListener("click", () => {
            ativarAba('tab-carteira');
        });
    }

    // Google OAuth button (popup flow)
    const btnGoogle = document.getElementById('btn-google-login');
    if (btnGoogle) btnGoogle.addEventListener('click', iniciarLoginGoogle);

    // Configuração de abas (botões no subtitle-tabs)
    const tabBtns = document.querySelectorAll(".subtitle-tabs .tab-btn");
    tabBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            const tabId = btn.getAttribute("data-tab");
            ativarAba(tabId);
        });
    });

    // Botões da página de gerenciamento de carteira
    initCarteiraGerenciar();
}

// Função para ativar uma aba programaticamente (escopo global)
function ativarAba(tabId) {
    const tabBtns = document.querySelectorAll(".subtitle-tabs .tab-btn");
    tabBtns.forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));

    // Ativa o botão correspondente
    const btn = document.querySelector(`.subtitle-tabs .tab-btn[data-tab="${tabId}"]`);
    if (btn) btn.classList.add("active");

    // Ativa o conteúdo
    document.getElementById(tabId).classList.add("active");
    document.body.classList.toggle("investment-mode", tabId === "tab-carteira" || tabId === "tab-carteira-gerenciar");
    document.body.classList.toggle("settings-mode", tabId === "tab-configuracoes" || tabId === "tab-perfil");

    // Mostra/esconde os controles do subtítulo conforme a aba
    document.getElementById("subtitle-right-controle")?.classList.toggle("hidden", tabId !== "tab-editar");
    document.getElementById("subtitle-right-carteira")?.classList.toggle("hidden", tabId !== "tab-carteira");
    document.getElementById("subtitle-right-config")?.classList.toggle("hidden", tabId !== "tab-perfil");

    // Re-renderiza para garantir a consistência das tabelas
    if (tabId === "tab-carteira") {
        if (typeof window.onInvestmentTabActivated === "function") {
            window.onInvestmentTabActivated();
        }
    } else if (tabId === "tab-configuracoes") {
        carregarSettings();
    } else if (tabId === "tab-carteira-gerenciar") {
        carregarCarteiraGerenciar();
    } else if (tabId === "tab-perfil") {
        carregarPerfil();
    } else {
        renderizarTabelas();
    }
    atualizarVisibilidadeBotoes();
}

// Estado do popup OAuth em andamento: evita listeners duplicados (o login e a
// reautorização do 2FA usam o mesmo popup) e limpa tudo ao fechar/cancelar.
let googleOAuthListener = null;
let googleOAuthPopup = null;

function limparGoogleOAuth() {
    if (googleOAuthListener) {
        window.removeEventListener('message', googleOAuthListener);
        googleOAuthListener = null;
    }
    if (googleOAuthPopup) {
        try { googleOAuthPopup.close(); } catch (e) {}
        googleOAuthPopup = null;
    }
}

// Abre o popup do Google OAuth e entrega o authorization code ao callback.
// Reutilizado pelo login e pela reautorização do 2FA.
function iniciarGoogleOAuth(onCode) {
    // O servidor informa se o OAuth está ativo (via /api/auth/status); sem a
    // confirmação, o botão permanece oculto (segurança por padrão).
    if (window.GOOGLE_OAUTH_ENABLED !== true) {
        alert('Login com Google desativado pelo administrador.');
        return;
    }

    const meta = document.querySelector('meta[name="google-client-id"]');
    const clientId = meta ? meta.getAttribute('content') : '';
    if (!clientId) {
        alert('Google Client ID não configurado. Adicione uma meta tag name="google-client-id" no HTML.');
        return;
    }

    limparGoogleOAuth();

    // Abre o popup primeiro (dentro do gesto do usuário, evita bloqueio de
    // popup) e navega para o Google após obter o state nonce do servidor.
    const w = window.open('', 'google_oauth', 'width=600,height=700');
    if (!w) {
        alert('Habilite popups para usar o login com Google.');
        return;
    }
    googleOAuthPopup = w;

    // O state é um nonce aleatório emitido pelo servidor (ISSUE 5): uso
    // único, com TTL, vinculado à origin — não é mais a origin fixa.
    fetch('/api/auth/oauth/state', { method: 'POST' })
        .then(resp => resp.json().then(d => ({ ok: resp.ok, d })))
        .then(({ ok, d }) => {
            if (!ok || !d.state) {
                alert(d.detail || 'Não foi possível iniciar o login com Google.');
                try { w.close(); } catch(e){}
                return;
            }
            const redirect = `${window.location.origin}/google_oauth_callback.html`;
            const scope = 'openid email profile';
            const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?`
                + `client_id=${encodeURIComponent(clientId)}`
                + `&response_type=code`
                + `&redirect_uri=${encodeURIComponent(redirect)}`
                + `&scope=${encodeURIComponent(scope)}`
                + `&state=${encodeURIComponent(d.state)}`;
            try { w.location.href = authUrl; } catch(e){}
        })
        .catch(() => {
            alert('Não foi possível iniciar o login com Google.');
            try { w.close(); } catch(e){}
        });

    let timer = null;

    function onMessage(e) {
        if (e.origin !== window.location.origin) return;
        const data = e.data || {};
        if (data.type === 'google-auth-code' && data.code) {
            if (timer) clearInterval(timer);
            limparGoogleOAuth();
            onCode(data.code, data.state || '');
        }
    }

    googleOAuthListener = onMessage;
    window.addEventListener('message', onMessage);

    // Se o usuário fechar o popup sem concluir, remove o listener (evita que
    // um fluxo posterior dispare também o callback antigo).
    timer = setInterval(() => {
        if (w.closed) {
            clearInterval(timer);
            if (googleOAuthListener === onMessage) limparGoogleOAuth();
        }
    }, 1000);
}

function iniciarLoginGoogle() {
    iniciarGoogleOAuth((code, state) => autenticarViaGoogle(code, state));
}

async function autenticarViaGoogle(code, state) {
    exibirLoading(true);
    try {
        const resp = await fetch('/api/auth/login/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, state })
        });
        const data = await resp.json();
        if (resp.ok) {
            // Backend definiu o cookie de sessão; fecha modal e recarrega
            authModal.classList.remove('active');
            atualizarVisibilidadeBotoes();
            carregarDadosDoAno();
        } else {
            const msg = Array.isArray(data.detail)
                ? data.detail.map(e => e.msg || JSON.stringify(e)).join('; ')
                : (data.detail || 'Falha no login via Google.');
            alert(msg);
        }
    } catch (e) {
        console.error('Erro OAuth Google', e);
        alert('Erro de conexão no login via Google.');
    } finally {
        exibirLoading(false);
    }
}

// Tenta detectar se o usuário está logado no Google e mostra a foto de perfil
function atualizarBotaoGoogle() {
    // Botão "Conectar com Google" do reset de 2FA só aparece se o OAuth estiver ativo
    const btnMfaGoogleGroup = document.getElementById('mfa-google-group');
    if (btnMfaGoogleGroup) {
        btnMfaGoogleGroup.classList.toggle('hidden', window.GOOGLE_OAUTH_ENABLED !== true);
    }

    const btnGoogle = document.getElementById('btn-google-login');
    if (!btnGoogle) return;

    const btnContent = document.getElementById('google-btn-content');
    const profilePic = document.getElementById('google-profile-pic');

    // Tenta carregar a foto do perfil do cache localStorage (salva no último login)
    const savedPic = localStorage.getItem('google_profile_pic');
    if (savedPic) {
        if (btnContent) btnContent.classList.add('hidden');
        if (profilePic) {
            profilePic.src = savedPic;
            profilePic.classList.remove('hidden');
        }
        btnGoogle.title = 'Conectado ao Google';
        return;
    }

    // Tenta usar a API do Google para verificar se o usuário tem sessão ativa
    // Via Google Identity Services (se carregado)
    if (typeof google !== 'undefined' && google.accounts && google.accounts.id) {
        try {
            google.accounts.id.initialize({
                client_id: document.querySelector('meta[name="google-client-id"]')?.getAttribute('content'),
                callback: () => {}
            });
            // Não faz nada automaticamente, apenas verifica
        } catch (e) {
            // Ignora
        }
    }
}

// Salva a foto do Google para uso futuro
function salvarFotoGoogle(url) {
    if (url) {
        localStorage.setItem('google_profile_pic', url);
        atualizarBotaoGoogle();
    }
}

// Alterna a tela de autenticação visível
function showAuthScreen(screenId) {
    document.querySelectorAll(".auth-screen").forEach(screen => {
        screen.classList.add("hidden");
    });
    document.getElementById(screenId).classList.remove("hidden");
}

// --- Confirmação de senha -------------------------------------------------
// Compara senha e confirmação (ambas preenchidas) para habilitar o envio.
function senhasConferem(senhaId, confirmacaoId) {
    const senha = document.getElementById(senhaId);
    const confirmacao = document.getElementById(confirmacaoId);
    if (!senha || !confirmacao) return false;
    return senha.value.length > 0 && senha.value === confirmacao.value;
}

function atualizarBotaoConfirmacaoSenha(botaoId, senhaId, confirmacaoId) {
    const botao = document.getElementById(botaoId);
    if (botao) botao.disabled = !senhasConferem(senhaId, confirmacaoId);
}

function configurarConfirmacaoSenha(senhaId, confirmacaoId, botaoId) {
    const senha = document.getElementById(senhaId);
    const confirmacao = document.getElementById(confirmacaoId);
    if (!senha || !confirmacao) return;
    const atualizar = () => atualizarBotaoConfirmacaoSenha(botaoId, senhaId, confirmacaoId);
    senha.addEventListener("input", atualizar);
    confirmacao.addEventListener("input", atualizar);
    atualizar();
}

// Verifica se está logado (cookie HttpOnly não é legível via JS: consulta o servidor)
async function verificarAutenticacao() {
    try {
        const resp = await fetch("/api/auth/status");
        const data = await resp.json();
        const autenticado = data.authenticated === true;
        // Papel do usuário atual (ISSUE 2): gerência de tipos só para admin
        window.USUARIO_ATUAL = { is_admin: data.is_admin === true };
        // Login Google habilitado? (variável GOOGLE_OAUTH_ENABLED + credenciais)
        window.GOOGLE_OAUTH_ENABLED = data.google_oauth_enabled === true;
        if (autenticado) {
            authModal.classList.remove("active");
            carregarDadosDoAno();
            atualizarVisibilidadeBotoes();
            atualizarVisibilidadeGerenciaTipos();
            // Se já autenticado, tenta mostrar foto do Google
            atualizarBotaoGoogle();
        } else {
            authModal.classList.add("active");
            showAuthScreen("auth-login-step1");
            document.getElementById("login-username").focus();
            atualizarVisibilidadeBotoes();
            atualizarBotaoGoogle();
        }
    } catch (e) {
        console.error("Erro ao verificar autenticação:", e);
        // Falha de rede: mostra a tela de login por segurança
        authModal.classList.add("active");
        showAuthScreen("auth-login-step1");
        atualizarVisibilidadeBotoes();
    }
}

// Primeira etapa de Login (Usuário e Senha)
async function realizarLoginStep1() {
    const username = document.getElementById("login-username").value.trim();
    const password = document.getElementById("login-password").value;
    const errorEl = document.getElementById("login-step1-error");

    if (!username || !password) {
        errorEl.textContent = "Preencha todos os campos.";
        errorEl.classList.remove("hidden");
        return;
    }

    exibirLoading(true);
    try {
        const response = await fetch("/api/auth/login/step1", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();
        if (response.ok) {
            errorEl.classList.add("hidden");
            currentLoginUsername = username;
            showAuthScreen("auth-login-step2");
            document.getElementById("login-otp").focus();
        } else {
            errorEl.textContent = data.detail || "Usuário ou senha incorretos.";
            errorEl.classList.remove("hidden");
        }
    } catch (e) {
        console.error("Erro login etapa 1:", e);
        errorEl.textContent = "Erro de conexão com o servidor.";
        errorEl.classList.remove("hidden");
    } finally {
        exibirLoading(false);
    }
}

// Segunda etapa de Login (Google Authenticator 2FA)
async function realizarLoginStep2() {
    const code = document.getElementById("login-otp").value.trim();
    const errorEl = document.getElementById("login-step2-error");

    if (!code || code.length !== 6) {
        errorEl.textContent = "Insira o código de 6 dígitos.";
        errorEl.classList.remove("hidden");
        return;
    }

    exibirLoading(true);
    try {
        const response = await fetch("/api/auth/login/step2", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: currentLoginUsername, code })
        });

        const data = await response.json();
        if (response.ok) {
            errorEl.classList.add("hidden");
            authModal.classList.remove("active");

            // Limpa campos
            document.getElementById("login-username").value = "";
            document.getElementById("login-password").value = "";
            document.getElementById("login-otp").value = "";

            atualizarVisibilidadeBotoes();
            carregarDadosDoAno();
        } else {
            errorEl.textContent = data.detail || "Código de autenticação inválido.";
            errorEl.classList.remove("hidden");
        }
    } catch (e) {
        console.error("Erro login etapa 2:", e);
        errorEl.textContent = "Erro de conexão com o servidor.";
        errorEl.classList.remove("hidden");
    } finally {
        exibirLoading(false);
    }
}

// Cadastro de usuário
async function realizarCadastro() {
    const username = document.getElementById("register-username").value.trim();
    const password = document.getElementById("register-password").value;
    const confirmPassword = document.getElementById("register-password-confirm").value;
    const errorEl = document.getElementById("register-error");

    if (!username || !password || !confirmPassword) {
        errorEl.textContent = "Preencha todos os campos.";
        errorEl.classList.remove("hidden");
        return;
    }
    if (password.length < 8) {
        errorEl.textContent = "A senha deve ter no mínimo 8 caracteres.";
        errorEl.classList.remove("hidden");
        return;
    }
    if (password !== confirmPassword) {
        errorEl.textContent = "As senhas não coincidem.";
        errorEl.classList.remove("hidden");
        return;
    }

    exibirLoading(true);
    try {
        const response = await fetch("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();
        if (response.ok) {
            errorEl.classList.add("hidden");

            // Exibe a tela de configuração 2FA com QR Code
            const qrImg = document.getElementById("setup-qr-img");
            document.getElementById("setup-secret-key").value = data.totp_secret;
            qrImg.src = data.qr_data_uri || "";
            qrImg.style.display = data.qr_data_uri ? "" : "none";
            showAuthScreen("auth-setup-2fa");

            // Limpa formulário
            document.getElementById("register-username").value = "";
            document.getElementById("register-password").value = "";
            document.getElementById("register-password-confirm").value = "";
            atualizarBotaoConfirmacaoSenha("btn-register-submit", "register-password", "register-password-confirm");
        } else {
            errorEl.textContent = data.detail || "Erro ao criar conta de usuário.";
            errorEl.classList.remove("hidden");
        }
    } catch (e) {
        console.error("Erro ao registrar:", e);
        errorEl.textContent = "Erro de conexão com o servidor.";
        errorEl.classList.remove("hidden");
    } finally {
        exibirLoading(false);
    }
}

// Redefinição de senha com TOTP
async function realizarRedefinicaoSenha() {
    const username = document.getElementById("reset-username").value.trim();
    const code = document.getElementById("reset-otp").value.trim();
    const new_password = document.getElementById("reset-new-password").value;
    const confirmNewPassword = document.getElementById("reset-new-password-confirm").value;
    const errorEl = document.getElementById("reset-error");

    if (!username || !code || !new_password || !confirmNewPassword) {
        errorEl.textContent = "Preencha todos os campos.";
        errorEl.classList.remove("hidden");
        return;
    }
    if (new_password.length < 8) {
        errorEl.textContent = "A nova senha deve ter no mínimo 8 caracteres.";
        errorEl.classList.remove("hidden");
        return;
    }
    if (new_password !== confirmNewPassword) {
        errorEl.textContent = "As senhas não coincidem.";
        errorEl.classList.remove("hidden");
        return;
    }

    exibirLoading(true);
    try {
        const response = await fetch("/api/auth/reset-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, code, new_password })
        });

        const data = await response.json();
        if (response.ok) {
            errorEl.classList.add("hidden");
            alert("Senha redefinida com sucesso! Prossiga com o login.");
            showAuthScreen("auth-login-step1");

            // Limpa formulário
            document.getElementById("reset-username").value = "";
            document.getElementById("reset-otp").value = "";
            document.getElementById("reset-new-password").value = "";
            document.getElementById("reset-new-password-confirm").value = "";
            atualizarBotaoConfirmacaoSenha("btn-reset-submit", "reset-new-password", "reset-new-password-confirm");
        } else {
            errorEl.textContent = data.detail || "Dados incorretos ou código 2FA inválido.";
            errorEl.classList.remove("hidden");
        }
    } catch (e) {
        console.error("Erro ao redefinir:", e);
        errorEl.textContent = "Erro de conexão com o servidor.";
        errorEl.classList.remove("hidden");
    } finally {
        exibirLoading(false);
    }
}

// Logout
async function realizarLogout() {
    exibirLoading(true);
    try {
        // O cookie HttpOnly é enviado automaticamente; o servidor o invalida
        await fetch("/api/auth/logout", { method: "POST" });
    } catch (e) {
        console.error("Erro no logout:", e);
    } finally {
        // Cookie HttpOnly não pode ser removido via JS; o servidor já o apagou
        authModal.classList.add("active");
        showAuthScreen("auth-login-step1");
        exibirLoading(false);
        atualizarVisibilidadeBotoes();
        localStorage.removeItem('google_profile_pic');
        atualizarBotaoGoogle();
    }
}

// Atualizar a visibilidade dos botões de navegação
function atualizarVisibilidadeBotoes() {
    // Com cookie HttpOnly o JS não lê o token: usa o estado do modal como proxy
    const autenticado = !authModal.classList.contains("active");

    // Botão Gerenciar Categorias no subtítulo do Controle Financeiro
    const btnRedirect = document.getElementById("btn-settings-redirect");
    if (btnRedirect) {
        // Só mostra se estiver logado (independente da aba ativa)
        btnRedirect.classList.toggle("hidden", !autenticado);
    }

    // Botão Painel de Controle no header
    const btnProfile = document.getElementById("btn-profile");
    if (btnProfile) {
        btnProfile.classList.toggle("hidden", !autenticado);
    }

    // Botão Painel de Controle no subtítulo
    const btnPerfilRedirect = document.getElementById("btn-perfil-redirect");
    if (btnPerfilRedirect) {
        btnPerfilRedirect.classList.toggle("hidden", !autenticado);
    }

    // Botão Login com Google: só aparece quando o servidor confirma que o
    // OAuth está habilitado e configurado (GOOGLE_OAUTH_ENABLED + credenciais)
    const btnGoogle = document.getElementById("btn-google-login");
    if (btnGoogle) {
        btnGoogle.classList.toggle("hidden", window.GOOGLE_OAUTH_ENABLED !== true);
    }
}

// Manter compatibilidade com chamadas existentes
function atualizarVisibilidadeBotaoConfig() {
    atualizarVisibilidadeBotoes();
}

// Exportar CSV
async function exportarCSV() {
    exibirLoading(true);
    try {
        const response = await fetch("/api/transactions/download");

        if (!response.ok) throw new Error("Erro na exportação.");

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `dados_financeiros_${anoAtivo}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    } catch (e) {
        console.error("Erro ao exportar CSV:", e);
        alert("Não foi possível exportar os dados.");
    } finally {
        exibirLoading(false);
    }
}

// Importar CSV
async function importarCSV(file) {
    if (!file) return;

    const aviso = "ATENÇÃO: O upload de CSV substituirá TODOS os lançamentos existentes e atualizará tipos e categorias conforme o arquivo. Deseja prosseguir?";
    if (!confirm(aviso)) {
        if (inputUploadCsv) inputUploadCsv.value = "";
        return;
    }

    const formData = new FormData();
    formData.append("file", file);

    exibirLoading(true);
    try {
        const response = await fetch("/api/transactions/upload", {
            method: "POST",
            body: formData
        });

        const data = await response.json();
        if (response.ok) {
            alert(data.message || "Dados importados com sucesso!");
            await Promise.all([
                carregarDadosDoAno(),
                carregarSettings(),
            ]);
        } else {
            alert(`Falha na importação: ${data.detail || "Verifique a formatação do CSV."}`);
        }
    } catch (e) {
        console.error("Erro ao importar CSV:", e);
        alert("Ocorreu um erro de rede ao importar o CSV.");
    } finally {
        if (inputUploadCsv) inputUploadCsv.value = "";
        exibirLoading(false);
    }
}

// Inicialização e gerenciamento do Tema Claro/Escuro
function inicializarTema() {
    const temaSalvo = localStorage.getItem("tema");
    const btnTheme = document.getElementById("btn-theme-toggle");
    if (temaSalvo === "claro") {
        document.body.classList.add("light-theme");
        document.documentElement.setAttribute("data-theme", "light");
        if (btnTheme) btnTheme.innerHTML = '<i class="fa-solid fa-sun"></i>';
    } else {
        document.body.classList.remove("light-theme");
        document.documentElement.setAttribute("data-theme", "dark");
        if (btnTheme) btnTheme.innerHTML = '<i class="fa-solid fa-moon"></i>';
    }
}

function alternarTema() {
    const btnTheme = document.getElementById("btn-theme-toggle");
    if (document.body.classList.contains("light-theme")) {
        document.body.classList.remove("light-theme");
        document.documentElement.setAttribute("data-theme", "dark");
        localStorage.setItem("tema", "escuro");
        if (btnTheme) btnTheme.innerHTML = '<i class="fa-solid fa-moon"></i>';
    } else {
        document.body.classList.add("light-theme");
        document.documentElement.setAttribute("data-theme", "light");
        localStorage.setItem("tema", "claro");
        if (btnTheme) btnTheme.innerHTML = '<i class="fa-solid fa-sun"></i>';
    }
    // Re-renderiza gráficos para aplicar as cores corretas do novo tema
    atualizarGraficos();
    // Gráficos da carteira capturam as cores na renderização: precisa re-renderizar
    renderizarEvolucao();
    if (investmentPortfolio && carteiraViewMode === "yield") renderizarYieldCarteira();
    if (investmentPortfolio) renderDeviationChart(investmentPortfolio.assets || []);
}


// Atualiza dinamicamente o seletor de anos com base no banco de dados e regras
async function atualizarSeletorAnos() {
    const anoAtual = new Date().getFullYear();
    const anoSeguinte = anoAtual + 1;
    let anos = [anoAtual, anoSeguinte];

    try {
        const response = await fetch("/api/transactions/anos");
        if (response.ok) {
            const anosDb = await response.json();
            anosDb.forEach(ano => {
                const aInt = parseInt(ano);
                if (!isNaN(aInt) && !anos.includes(aInt)) {
                    anos.push(aInt);
                }
            });
        }
    } catch (e) {
        console.error("Erro ao carregar anos do banco:", e);
    }

    // Classificar por ordem decrescente
    anos.sort((a, b) => b - a);

    const valorAntes = selectAno.value;
    selectAno.innerHTML = "";
    anos.forEach(ano => {
        const option = document.createElement("option");
        option.value = ano;
        option.textContent = ano;
        selectAno.appendChild(option);
    });

    const valorAntesInt = parseInt(valorAntes);
    if (valorAntes && anos.includes(valorAntesInt)) {
        selectAno.value = valorAntes;
        anoAtivo = valorAntesInt;
    } else {
        selectAno.value = anoAtual;
        anoAtivo = anoAtual;
    }
}


// Carregar transações do backend
async function carregarDadosDoAno() {
    exibirLoading(true);
    try {
        await atualizarSeletorAnos();
        const response = await fetch(`/api/transactions?ano=${anoAtivo}`);

        if (response.status === 401) {
            realizarLogout();
            return;
        }

        if (!response.ok) throw new Error("Erro ao carregar dados do ano.");

        const transacoes = await response.json();
        processarEPivotarDados(transacoes);
        // Carrega dropdown de tipos e categorias para a tabela
        await carregarDropdownData();
        // Carrega dados de configurações (tipos e categorias)
        await carregarSettings();
        atualizarFiltroTipoOpcoes();
        atualizarFiltroCategoriaOpcoes();
        renderizarTabelas();
        atualizarMetricas();
        popularSeletorTipoDetalhe();
        atualizarGraficos();

        // Carrega dados do ano anterior em background para o comparativo
        carregarDadosAnoAnterior();

    } catch (e) {
        console.error(e);
        alert("Falha ao buscar lançamentos do servidor.");
    } finally {
        exibirLoading(false);
    }
}

// Busca dados do ano anterior para calcular comparativo % do Saldo Total
async function carregarDadosAnoAnterior() {
    try {
        const anoAnterior = anoAtivo - 1;
        const resp = await fetch(`/api/transactions?ano=${anoAnterior}`);
        if (!resp.ok) {
            dadosPivotadosAnoAnterior = [];
            atualizarMetricas();
            return;
        }
        const transacoesAnt = await resp.json();
        // Pivota os dados do ano anterior localmente
        const mapaAnt = {};
        transacoesAnt.forEach(t => {
            const chave = `${t.item.trim()}|||${t.tipo.trim()}|||${t.categoria.trim()}`;
            if (!mapaAnt[chave]) {
                mapaAnt[chave] = { item: t.item.trim(), tipo: t.tipo.trim(), categoria: t.categoria.trim(), meses: {} };
                for (let m = 1; m <= 12; m++) mapaAnt[chave].meses[m] = { valor: 0.0, pago: false };
            }
            if (t.mes >= 1 && t.mes <= 12) {
                mapaAnt[chave].meses[t.mes] = { valor: parseFloat(t.valor) || 0.0, pago: boolValue(t.pago) };
            }
        });
        dadosPivotadosAnoAnterior = Object.values(mapaAnt);
        // Re-renderiza as métricas agora que temos os dados do ano anterior
        atualizarMetricas();
    } catch (e) {
        console.warn("Não foi possível carregar dados do ano anterior:", e);
        dadosPivotadosAnoAnterior = [];
        atualizarMetricas();
    }
}

// Cache de dropdown data (tipos e categorias) para usar na tabela
let dropdownTiposCache = [];
let dropdownCategoriasCache = [];

async function carregarDropdownData() {
    try {
        const resp = await fetch("/api/transactions/dropdown-data");
        if (resp.ok) {
            const data = await resp.json();
            dropdownTiposCache = data.tipos || [];
            dropdownCategoriasCache = data.categorias || [];
        }
    } catch (e) {
        console.error("Erro ao carregar dropdown data:", e);
    }
}

function getTiposOptions() {
    if (dropdownTiposCache.length > 0) {
        return dropdownTiposCache.map(t => t.nome);
    }
    return ["Receita", "Despesa"];
}

function getCategoriasOptions() {
    if (dropdownCategoriasCache.length > 0) {
        return dropdownCategoriasCache.map(c => c.nome);
    }
    // Fallback: usa settingsCategorias
    if (settingsCategorias.length > 0) {
        return settingsCategorias.map(c => c.nome);
    }
    return [];
}

function getCategoriasPorTipo(tipoNome) {
    const cache = dropdownCategoriasCache.length > 0 ? dropdownCategoriasCache : settingsCategorias;
    if (!cache.length || !tipoNome) return [];
    return cache.filter(c => c.tipo_nome === tipoNome).map(c => c.nome);
}

// Função auxiliar: obtém nome do tipo a partir do nome de uma categoria
function getTipoNomeFromCategoria(catNome) {
    const cat = settingsCategorias.find(c => c.nome.toLowerCase() === (catNome || "").toLowerCase());
    if (cat && cat.tipo_nome) return cat.tipo_nome;
    const cached = dropdownCategoriasCache.find(c => c.nome.toLowerCase() === (catNome || "").toLowerCase());
    if (cached && cached.tipo_nome) return cached.tipo_nome;
    return "";
}

// Função auxiliar: deriva o tipo de um row (ou usa o armazenado)
function getTipoFromRow(row) {
    if (row._tipo && row._tipo.trim()) return row._tipo.trim();
    if (row.categoria && row.categoria.trim()) {
        const derivado = getTipoNomeFromCategoria(row.categoria);
        if (derivado) return derivado;
    }
    return row.tipo || "";
}

// Cria select de categoria com TODAS as categorias (sem filtrar por tipo)
function criarSelectCategoria(idxOriginal, catAtual) {
    const selectCat = document.createElement("select");
    selectCat.className = "cell-select";
    const todasCategorias = getCategoriasOptions();
    // Se linha nova, inclui opção vazia
    const catsParaExibir = catAtual === "" ? ["", ...todasCategorias] : todasCategorias;
    catsParaExibir.forEach(cat => {
        const opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat || "(Selecione)";
        if (catAtual === cat) opt.selected = true;
        selectCat.appendChild(opt);
    });
    // Se a categoria atual não está na lista (ex: veio do CSV), adiciona
    if (catAtual && !todasCategorias.includes(catAtual)) {
        const optManual = document.createElement("option");
        optManual.value = catAtual;
        optManual.textContent = catAtual;
        optManual.selected = true;
        selectCat.appendChild(optManual);
    }
    if (todasCategorias.length === 0 && !catAtual) {
        const optVazio = document.createElement("option");
        optVazio.value = "";
        optVazio.textContent = "(Sem categorias)";
        selectCat.appendChild(optVazio);
    }
    selectCat.addEventListener("change", (e) => {
        const novaCategoria = e.target.value.trim();
        dadosPivotados[idxOriginal].categoria = novaCategoria;
        // Deriva o tipo a partir da categoria selecionada
        const novoTipo = getTipoNomeFromCategoria(novaCategoria);
        dadosPivotados[idxOriginal]._tipo = novoTipo;
        // Garante que o tipo original também é atualizado
        dadosPivotados[idxOriginal].tipo = novoTipo || dadosPivotados[idxOriginal].tipo || "";
        atualizarMetricas();
        atualizarGraficos();
    });
    return selectCat;
}

// Transforma a lista plana em formato pivotado estruturado
function processarEPivotarDados(transacoes) {
    const mapa = {};

    transacoes.forEach(t => {
        // Chave de agrupamento base: Item, Tipo, Categoria
        const chave = `${t.item.trim()}|||${t.tipo.trim()}|||${t.categoria.trim()}`;

        if (!mapa[chave]) {
            const cat = t.categoria.trim();
            const tipoDerivado = getTipoNomeFromCategoria(cat) || t.tipo.trim();
            mapa[chave] = {
                item: t.item.trim(),
                tipo: t.tipo.trim(),
                _tipo: tipoDerivado,
                categoria: cat,
                meses: {}
            };
            // Inicializa todos os 12 meses zerados
            for (let m = 1; m <= 12; m++) {
                mapa[chave].meses[m] = { valor: 0.0, pago: false };
            }
        }

        // Atribui o valor do respectivo mês
        if (t.mes >= 1 && t.mes <= 12) {
            mapa[chave].meses[t.mes] = {
                valor: parseFloat(t.valor) || 0.0,
                pago: boolValue(t.pago)
            };
        }
    });

    dadosPivotados = Object.values(mapa);
}

// Popular seletor de Tipos no Detalhamento
function popularSeletorTipoDetalhe() {
    // Prioriza tipos do dropdown (cadastrados na tabela tipos)
    let tiposDisponiveis = getTiposOptions();

    // Se vazio, usa os tipos derivados das categorias nos dados pivotados
    if (tiposDisponiveis.length === 0) {
        tiposDisponiveis = [...new Set(dadosPivotados.map(d => getTipoFromRow(d)).filter(t => t.trim() !== ""))];
    }

    selectTipoDetalhe.innerHTML = "";

    if (tiposDisponiveis.length === 0) {
        tiposDisponiveis.push("Receita", "Despesa");
    }

    tiposDisponiveis.forEach(tipo => {
        const option = document.createElement("option");
        option.value = tipo;
        option.textContent = tipo;
        if (tipo === tipoDetalheSelecionado) {
            option.selected = true;
        }
        selectTipoDetalhe.appendChild(option);
    });

    if (!tiposDisponiveis.includes(tipoDetalheSelecionado)) {
        tipoDetalheSelecionado = tiposDisponiveis[0];
    }
}

// Atualizar opções do filtro de Tipo com base nos dados carregados
function atualizarFiltroTipoOpcoes() {
    const selectFiltroTipo = document.getElementById("filter-tipo");
    if (!selectFiltroTipo) return;

    const tipos = getTiposOptions();
    const valorAtual = filtroTipoAtivo;

    selectFiltroTipo.innerHTML = '<option value="Todos">Todos</option>';
    tipos.forEach(tp => {
        const opt = document.createElement("option");
        opt.value = tp;
        opt.textContent = tp;
        if (tp === valorAtual) opt.selected = true;
        selectFiltroTipo.appendChild(opt);
    });

    if (!tipos.includes(valorAtual) && valorAtual !== "Todos") {
        filtroTipoAtivo = "Todos";
        selectFiltroTipo.value = "Todos";
    }
}

// Atualizar opções do filtro de Categoria com base nos dados carregados
function atualizarFiltroCategoriaOpcoes() {
    const selectFiltroCat = document.getElementById("filter-categoria");
    if (!selectFiltroCat) return;

    // Prioriza categorias do dropdown (cadastradas na tabela categorias)
    let categorias = getCategoriasOptions();

    // Se vazio, usa as categorias presentes nos dados pivotados
    if (categorias.length === 0) {
        categorias = [...new Set(dadosPivotados.map(d => d.categoria).filter(c => c.trim() !== ""))];
    }

    selectFiltroCat.innerHTML = '<option value="Todas">Todas</option>';
    categorias.forEach(cat => {
        const opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat;
        if (cat === filtroCategoriaAtiva) {
            opt.selected = true;
        }
        selectFiltroCat.appendChild(opt);
    });

    if (!categorias.includes(filtroCategoriaAtiva)) {
        filtroCategoriaAtiva = "Todas";
        selectFiltroCat.value = "Todas";
    }
}

// Renderiza a tabela de lançamentos
function renderizarTabelas() {
    renderizarTabelaEdicao();
}

// Renderiza a Tabela Interativa de Edição
function renderizarTabelaEdicao() {
    const tabela = document.getElementById("tabela-edicao");
    const thead = tabela.querySelector("thead");
    const tbody = tabela.querySelector("tbody");

    thead.innerHTML = "";
    tbody.innerHTML = "";

    // 1. Cria Cabeçalho
    const headerRow = document.createElement("tr");

    // Colunas fixas
    const thAcoes = document.createElement("th");
    thAcoes.innerHTML = '<i class="fa-solid fa-gear"></i>';
    thAcoes.style.width = "50px";
    headerRow.appendChild(thAcoes);

    const thItem = document.createElement("th");
    thItem.textContent = "Item";
    headerRow.appendChild(thItem);

    const thCategoria = document.createElement("th");
    thCategoria.textContent = "Categoria";
    thCategoria.style.width = "200px";
    headerRow.appendChild(thCategoria);

    // Colunas de meses filtrados
    const mesAtualNomeHeader = MESES_MAPA[new Date().getMonth() + 1];
    const mesesAExibir = mesFiltrado === "Ano Completo" ? LISTA_MESES : [mesFiltrado];
    mesesAExibir.forEach(mes => {
        const thMesVal = document.createElement("th");
        thMesVal.textContent = mes;
        thMesVal.style.textAlign = "right";
        thMesVal.style.width = "100px";
        // Destaca o cabeçalho do mês atual
        if (mes === mesAtualNomeHeader) {
            thMesVal.classList.add("th-mes-atual");
        }
        headerRow.appendChild(thMesVal);

        const thMesPago = document.createElement("th");
        // Não exibir título da coluna Pago — cabeçalho intencionalmente vazio
        thMesPago.textContent = "";
        thMesPago.className = "th-pago";
        if (mes === mesAtualNomeHeader) {
            thMesPago.classList.add("th-mes-atual");
        }
        thMesPago.style.textAlign = "left";
        thMesPago.style.width = "40px";
        thMesPago.style.paddingLeft = "6px";
        headerRow.appendChild(thMesPago);
    });

    thead.appendChild(headerRow);

    // Ordenação idêntica ao original: Tipo desc, Pago asc, Valor desc, Categoria desc, Item asc
    const mesAtualNome = MESES_MAPA[new Date().getMonth() + 1];
    const mesOrdenacao = mesFiltrado === "Ano Completo" ? mesAtualNome : mesFiltrado;
    const numMesOrdenacao = MAPA_REVERSO_MES[mesOrdenacao];

    const dadosOrdenados = [...dadosPivotados].sort((a, b) => {
        // Linhas novas sempre vêm primeiro
        if (a.isNew && !b.isNew) return -1;
        if (!a.isNew && b.isNew) return 1;

        // Tipo desc (usando tipo derivado da categoria)
        const prioridadeTipo = { "Receita": 4, "Despesa": 3, "Investimento": 2, "Reserva": 1 };
        const pA = prioridadeTipo[getTipoFromRow(a)] || 0;
        const pB = prioridadeTipo[getTipoFromRow(b)] || 0;
        if (pA !== pB) return pB - pA; // Descending

        // Pago do mês atual asc
        const pagoA = a.meses[numMesOrdenacao]?.pago ? 1 : 0;
        const pagoB = b.meses[numMesOrdenacao]?.pago ? 1 : 0;
        if (pagoA !== pagoB) return pagoA - pagoB; // Ascending

        // Valor do mês atual desc
        const valA = (a.meses[numMesOrdenacao]?.valor === null || a.meses[numMesOrdenacao]?.valor === undefined) ? 0 : a.meses[numMesOrdenacao].valor;
        const valB = (b.meses[numMesOrdenacao]?.valor === null || b.meses[numMesOrdenacao]?.valor === undefined) ? 0 : b.meses[numMesOrdenacao].valor;
        if (valA !== valB) return valB - valA; // Descending

        // Categoria desc
        const catA = a.categoria || "";
        const catB = b.categoria || "";
        if (catA !== catB) return catB.localeCompare(catA);

        // Item asc
        const itemA = a.item || "";
        const itemB = b.item || "";
        return itemA.localeCompare(itemB);
    });

    const dadosFiltrados = dadosOrdenados.filter(row => {
        // Linhas novas adicionadas pelo usuário nunca são ocultadas
        if (row.isNew) return true;

        const tipoRow = getTipoFromRow(row);
        const matchTipo = filtroTipoAtivo === "Todos" || tipoRow === filtroTipoAtivo;
        const matchCategoria = filtroCategoriaAtiva === "Todas" || row.categoria === filtroCategoriaAtiva;
        if (!matchTipo || !matchCategoria) return false;

        // Filtro para ocultar registros com valores já efetivados
        if (ocultarEfetivadosAtivo) {
            if (mesFiltrado !== "Ano Completo") {
                const numMes = MAPA_REVERSO_MES[mesFiltrado];
                const dadosMes = row.meses[numMes];
                // Se no mês filtrado este item já estiver efetivado (pago: true), oculta
                if (boolValue(dadosMes?.pago)) {
                    return false;
                }
            } else {
                // Selecionando Ano Completo:
                // O item é ocultado apenas se já tiver ao menos um valor efetivado
                // e NÃO tiver nenhum mês com lançamento pendente de efetivação.
                // Se em algum mês houver item não efetivado com valor, ele permanece visível.
                let temAlgumEfetivado = false;
                let temPendenteComValor = false;

                for (let m = 1; m <= 12; m++) {
                    const dm = row.meses[m];
                    const valor = parseFloat(dm?.valor);
                    const temValor = !isNaN(valor) && valor !== 0 && dm?.valor !== null && dm?.valor !== undefined;
                    const pago = boolValue(dm?.pago);

                    if (pago) {
                        temAlgumEfetivado = true;
                    }
                    if (!pago && temValor) {
                        temPendenteComValor = true;
                    }
                }

                if (temAlgumEfetivado && !temPendenteComValor) {
                    return false;
                }
            }
        }

        return true;
    });

    // 2. Preenche o corpo
    dadosFiltrados.forEach((row, idx) => {
        // Encontra o index real no array original dadosPivotados
        const idxOriginal = dadosPivotados.findIndex(d => d === row);

        const tr = document.createElement("tr");

        // Aplica classe de cor baseada no Tipo derivado da categoria
        const tipoDerivado = getTipoFromRow(row).toLowerCase();
        if (tipoDerivado === "receita") tr.className = "row-receita";
        else if (tipoDerivado === "despesa") tr.className = "row-despesa";
        else if (tipoDerivado === "investimento") tr.className = "row-investimento";
        else if (tipoDerivado === "reserva") tr.className = "row-reserva";
        else tr.className = "row-padrao";

        // Botão Deletar
        const tdDel = document.createElement("td");
        tdDel.style.textAlign = "left";
        tdDel.style.width = "50px";
        tdDel.style.paddingLeft = "6px";
        tdDel.innerHTML = `<button class="btn-delete-row" onclick="excluirLinha(${idxOriginal})" title="Excluir Lançamento"><i class="fa-solid fa-trash-can"></i></button>`;
        tr.appendChild(tdDel);

        // Input Item
        const tdItem = document.createElement("td");
        const inputItem = document.createElement("input");
        inputItem.type = "text";
        inputItem.className = "cell-input";
        inputItem.value = row.item;
        inputItem.addEventListener("change", (e) => {
            dadosPivotados[idxOriginal].item = e.target.value.trim();
            atualizarMetricas();
            atualizarGraficos();
        });
        tdItem.appendChild(inputItem);
        tr.appendChild(tdItem);

        // Select Categoria (TODAS as categorias, sem filtrar por tipo)
        const tdCat = document.createElement("td");
        const selectCat = criarSelectCategoria(idxOriginal, row.categoria);
        tdCat.appendChild(selectCat);
        tr.appendChild(tdCat);

        // Inputs dos meses
        mesesAExibir.forEach(mes => {
            const numMes = MAPA_REVERSO_MES[mes];
            const dadosMes = row.meses[numMes] || { valor: null, pago: false };

            // Célula Valor
            const tdVal = document.createElement("td");
            const inputVal = document.createElement("input");
            inputVal.type = "number";
            inputVal.step = "0.01";
            inputVal.className = "cell-input cell-input-number";

            // Exibir vazio se o valor for null ou undefined (em branco)
            const valorExibido = (dadosMes.valor === null || dadosMes.valor === undefined) ? "" : (dadosMes.valor === 0 ? "0.00" : dadosMes.valor.toFixed(2));
            inputVal.value = valorExibido;

            inputVal.addEventListener("change", (e) => {
                let v = e.target.value === "" ? null : parseFloat(e.target.value);
                if (isNaN(v)) v = null;
                dadosPivotados[idxOriginal].meses[numMes].valor = v;
                e.target.value = (v === null || v === undefined) ? "" : (v === 0 ? "0.00" : v.toFixed(2));
                atualizarMetricas();
                atualizarGraficos();
            });
            tdVal.appendChild(inputVal);
            tr.appendChild(tdVal);

            // Célula Pago (Checkbox)
            const tdPago = document.createElement("td");
            tdPago.className = "td-pago";
            tdPago.style.textAlign = "left";
            tdPago.style.paddingLeft = "6px";
            const inputPago = document.createElement("input");
            inputPago.type = "checkbox";
            inputPago.className = "table-checkbox";
            inputPago.checked = dadosMes.pago;
            inputPago.addEventListener("change", (e) => {
                dadosPivotados[idxOriginal].meses[numMes].pago = e.target.checked;
                atualizarMetricas();
                atualizarGraficos();
            });
            tdPago.appendChild(inputPago);
            tr.appendChild(tdPago);
        });

        tbody.appendChild(tr);
    });
}

// Adicionar Linha Vazia
function adicionarLinha() {
    const novaLinha = {
        item: "",
        tipo: "",
        _tipo: "",
        categoria: "",
        meses: {},
        isNew: true
    };

    // Inicializa meses com valor nulo (em branco) e pago=false
    for (let m = 1; m <= 12; m++) {
        novaLinha.meses[m] = { valor: null, pago: false };
    }

    dadosPivotados.push(novaLinha);
    renderizarTabelas();

    // Rola a tabela de edição para o topo para facilitar visualização
    setTimeout(() => {
        const container = document.querySelector("#tab-editar .table-container");
        if (container) container.scrollTop = 0;
    }, 100);
}

// Excluir Linha
function excluirLinha(index) {
    if (confirm("Deseja realmente remover esta linha do lançamento?")) {
        dadosPivotados.splice(index, 1);
        renderizarTabelas();
        atualizarMetricas();
        atualizarGraficos();
    }
}

// Propagar valores do mês ativo para os meses seguintes
function propagarValores() {
    if (mesFiltrado === "Ano Completo") return;

    const numMesOrigem = MAPA_REVERSO_MES[mesFiltrado];
    if (!numMesOrigem || numMesOrigem === 12) {
        alert("Não é possível propagar a partir de Dezembro.");
        return;
    }

    if (!confirm(`Deseja propagar os valores maiores que R$ 0,00 de ${mesFiltrado} para os meses seguintes (onde o valor for R$ 0,00)?`)) {
        return;
    }

    let alterados = 0;
    dadosPivotados.forEach(row => {
        const valorOrigem = parseFloat(row.meses[numMesOrigem].valor) || 0.0;

        if (valorOrigem > 0) {
            // Varre meses futuros (numMesOrigem + 1 até 12)
            for (let m = numMesOrigem + 1; m <= 12; m++) {
                const valorFuturo = parseFloat(row.meses[m].valor) || 0.0;
                if (valorFuturo === 0) {
                    row.meses[m].valor = valorOrigem;
                    row.meses[m].pago = false; // Define como previsto
                    alterados++;
                }
            }
        }
    });

    if (alterados > 0) {
        renderizarTabelas();
        atualizarMetricas();
        atualizarGraficos();
        alert(`${alterados} valores vazios foram preenchidos com sucesso.`);
    } else {
        alert("Nenhum valor elegível para propagação foi encontrado.");
    }
}

// Atualiza os painéis de métrica e cards de resumo
function atualizarMetricas() {
    atualizarCardsTipos();
}

function ajustarCorMetrica(elemento, valor) {
    if (valor > 0) {
        elemento.style.color = "var(--color-receita)";
    } else if (valor < 0) {
        elemento.style.color = "var(--color-despesa)";
    } else {
        elemento.style.color = "var(--text-primary)";
    }
}

// Despivota dados em memória e salva no banco de dados via API
async function salvarDadosServidor() {
    exibirLoading(true);
    try {
        const transacoesPlanas = [];

        dadosPivotados.forEach(row => {
            // Deriva o tipo da categoria sempre antes de salvar
            const tipoParaSalvar = getTipoFromRow(row);
            const categoriaParaSalvar = row.categoria.trim();
            // Só exporta se pelo menos uma coluna Item/Categoria estiver preenchida
            if (row.item.trim() || categoriaParaSalvar) {
                // Para cada um dos 12 meses
                for (let m = 1; m <= 12; m++) {
                    const dadosMes = row.meses[m] || { valor: null, pago: false };
                    const valorSalvo = (dadosMes.valor === null || dadosMes.valor === undefined) ? 0.0 : (parseFloat(dadosMes.valor) || 0.0);

                    transacoesPlanas.push({
                        ano: anoAtivo,
                        mes: m,
                        item: row.item.trim(),
                        tipo: tipoParaSalvar,
                        categoria: categoriaParaSalvar,
                        valor: valorSalvo,
                        pago: boolValue(dadosMes.pago)
                    });
                }
            }
        });

        const response = await fetch(`/api/transactions/bulk-save?ano=${anoAtivo}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(transacoesPlanas)
        });

        if (response.status === 401) {
            realizarLogout();
            return;
        }

        if (!response.ok) throw new Error("Erro ao salvar transações no servidor.");

        alert(`Lançamentos do ano ${anoAtivo} salvos com sucesso!`);
        carregarDadosDoAno(); // Recarrega para consolidar os dados

    } catch (e) {
        console.error(e);
        alert("Falha ao salvar dados no servidor. Verifique sua conexão.");
    } finally {
        exibirLoading(false);
    }
}

// Atualiza todos os gráficos
function atualizarGraficos() {
    // 1. Gera lista de transações planas virtuais (temporárias) com base no estado atual da tabela
    // para alimentar os métodos de plotagem
    const transacoesVirtuais = [];
    dadosPivotados.forEach(row => {
        const tipoRow = getTipoFromRow(row);
        for (let m = 1; m <= 12; m++) {
            transacoesVirtuais.push({
                mes: m,
                tipo: tipoRow,
                categoria: row.categoria,
                item: row.item,
                valor: row.meses[m].valor,
                pago: row.meses[m].pago
            });
        }
    });

    // 2. Chama funções do charts.js
    atualizarGraficoMensal(transacoesVirtuais);
    atualizarGraficosDetalhamento(transacoesVirtuais, tipoDetalheSelecionado, apenasPagosDetalhe, mesFiltrado);
}

// Utilitários de Interface
function exibirLoading(visivel) {
    if (visivel) {
        loadingOverlay.classList.remove("hidden");
    } else {
        loadingOverlay.classList.add("hidden");
    }
}

function formatarMoeda(valor) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
}

function boolValue(val) {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') return val.toLowerCase() === 'true';
    return !!val;
}

// --- Gráficos (ex charts.js) ---
let chartMensalInstancia = null;
let chartRoscaInstancia = null;
let chartBarrasHInstancia = null;

// Metodo de calculo da linha de media das Entradas no grafico de Evolucao Mensal
let tipoMediaMensal = "sem_minmax"; // "media" | "sem_minmax" | "mediana"

const MEDIA_LABELS = {
    media: "Média Anual",
    sem_minmax: "Média (sem min/máx)",
    mediana: "Mediana",
};

const CORES_RGB = {
    "Receita": [0, 158, 115],      // Okabe-Ito Verde-azulado (#009E73)
    "Despesa": [213, 94, 0],       // Okabe-Ito Vermelhão (#D55E00)
    "Investimento": [0, 114, 178], // Okabe-Ito Azul profundo (#0072B2)
    "Reserva": [240, 228, 66]      // Okabe-Ito Amarelo (#F0E442)
};

const CORES_EXTRAS_RGB = [
    [86, 180, 233],   // #56B4E9 Céu
    [204, 121, 167],  // #CC79A7 Roxo-rosado
    [230, 159, 0],    // #E69F00 Laranja
    [153, 153, 153]   // #999999 Cinza
];

function corTextoTema() {
    return getComputedStyle(document.body).getPropertyValue('--text').trim()
        || getComputedStyle(document.body).getPropertyValue('--text-primary').trim()
        || '#1f2328';
}

function corTextoSecundarioTema() {
    return getComputedStyle(document.body).getPropertyValue('--muted').trim()
        || getComputedStyle(document.body).getPropertyValue('--text-secondary').trim()
        || '#6b7280';
}

function gerarCoresCategoriasDistintas(rgbBase, quantidade) {
    const cores = [];
    const opMax = 0.95;
    const opMin = 0.35;
    for (let i = 0; i < quantidade; i++) {
        const opacidade = quantidade === 1
            ? opMax
            : opMax - (i * (opMax - opMin) / (quantidade - 1));
        cores.push(`rgba(${rgbBase[0]}, ${rgbBase[1]}, ${rgbBase[2]}, ${opacidade.toFixed(2)})`);
    }
    return cores;
}

function obterCorTipoRGB(tipoStr, index = 0) {
    if (!tipoStr) return CORES_EXTRAS_RGB[index % CORES_EXTRAS_RGB.length];
    const busca = tipoStr.trim().charAt(0).toUpperCase() + tipoStr.trim().slice(1).toLowerCase();
    if (busca === "Entrada" || busca === "Entradas") return CORES_RGB["Receita"];
    if (busca === "Saída" || busca === "Saídas" || busca === "Saida" || busca === "Saidas") return CORES_RGB["Despesa"];
    if (CORES_RGB[busca]) {
        return CORES_RGB[busca];
    }
    return CORES_EXTRAS_RGB[index % CORES_EXTRAS_RGB.length];
}

// Calcula a média mensal de um tipo conforme o método selecionado.
// valores: os 12 valores mensais (efetivado + previsto de cada mês).
function calcularMediaTipo(valores, metodo) {
    const total = valores.reduce((a, b) => a + b, 0);
    if (metodo === "sem_minmax") {
        // Descarta apenas o menor e o maior valor do ano e divide por 10
        const ordenados = [...valores].sort((a, b) => a - b);
        return ordenados.slice(1, -1).reduce((a, b) => a + b, 0) / 10.0;
    }
    if (metodo === "mediana") {
        // 12 meses ordenados: mediana = média dos 2 valores centrais
        const ordenados = [...valores].sort((a, b) => a - b);
        const meio = Math.floor(ordenados.length / 2);
        return (ordenados[meio - 1] + ordenados[meio]) / 2.0;
    }
    // Média comum: somatório dos 12 meses dividido por 12
    return total / 12.0;
}


function obterTodosTipos() {
    const tiposSet = new Set();
    const padroes = ["Receita", "Despesa", "Investimento", "Reserva"];
    padroes.forEach(t => tiposSet.add(t));

    // Inclui tipos do cache de configurações se houver
    if (typeof getTiposOptions === "function") {
        getTiposOptions().forEach(t => {
            if (t) tiposSet.add(t.trim().charAt(0).toUpperCase() + t.trim().slice(1).toLowerCase());
        });
    }

    // Inclui tipos presentes nos dados do ano atual
    dadosPivotados.forEach(row => {
        const t = getTipoFromRow(row).trim();
        if (t) tiposSet.add(t.charAt(0).toUpperCase() + t.slice(1).toLowerCase());
    });

    // Inclui tipos presentes nos dados do ano anterior
    if (dadosPivotadosAnoAnterior && dadosPivotadosAnoAnterior.length > 0) {
        dadosPivotadosAnoAnterior.forEach(row => {
            const t = (row.tipo || "").trim();
            if (t) tiposSet.add(t.charAt(0).toUpperCase() + t.slice(1).toLowerCase());
        });
    }

    return Array.from(tiposSet).sort((a, b) => {
        const idxA = padroes.indexOf(a);
        const idxB = padroes.indexOf(b);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a.localeCompare(b);
    });
}

// Renderiza a tabela (Tipo | Efetivado | Previsto | Total) usada nos cards de detalhamento.
function obterEstiloCorSaldo(valor) {
    if (valor > 0) return "color: var(--color-receita);";
    if (valor < 0) return "color: var(--color-despesa);";
    return "color: var(--text-primary);";
}

function renderTabelaTipoDetalhe(bodyEl, dados, totaisEntradas, totaisSaidas) {
    if (!bodyEl) return;

    const saldoEf = totaisEntradas.ef - totaisSaidas.ef;
    const saldoPrev = totaisEntradas.prev - totaisSaidas.prev;
    const saldoTotal = totaisEntradas.total - totaisSaidas.total;

    let html = `
        <table class="card-tipo-table">
            <thead>
                <tr>
                    <th style="text-align: left;">Tipo</th>
                    <th class="numeric">Efetivado</th>
                    <th class="numeric">Previsto</th>
                    <th class="numeric">Total</th>
                </tr>
            </thead>
            <tbody>
    `;

    dados.forEach(d => {
        html += `
            <tr>
                <td style="text-align: left;">
                    <span class="tipo-badge">
                        <span class="tipo-badge-dot" style="background-color: rgb(${d.rgb.join(',')});"></span>
                        ${d.tipo}
                    </span>
                </td>
                <td class="numeric">${formatarMoeda(d.ef)}</td>
                <td class="numeric" style="color: var(--text-secondary);">${formatarMoeda(d.prev)}</td>
                <td class="numeric" style="font-weight: 600;">${formatarMoeda(d.total)}</td>
            </tr>
        `;
    });

    html += `
            </tbody>
            <tfoot>
                <tr class="total-row">
                    <td style="text-align: left;">
                        <span class="tipo-badge" style="color: var(--color-receita);">
                            <i class="fa-solid fa-arrow-down" style="font-size: 10px;"></i> Entradas
                        </span>
                    </td>
                    <td class="numeric" style="color: var(--color-receita);">${formatarMoeda(totaisEntradas.ef)}</td>
                    <td class="numeric" style="color: var(--color-receita); opacity: 0.8;">${formatarMoeda(totaisEntradas.prev)}</td>
                    <td class="numeric" style="color: var(--color-receita); font-weight: 700;">${formatarMoeda(totaisEntradas.total)}</td>
                </tr>
                <tr class="total-row" style="border-top: none;">
                    <td style="text-align: left;">
                        <span class="tipo-badge" style="color: var(--color-despesa);">
                            <i class="fa-solid fa-arrow-up" style="font-size: 10px;"></i> Saídas
                        </span>
                    </td>
                    <td class="numeric" style="color: var(--color-despesa);">${formatarMoeda(totaisSaidas.ef)}</td>
                    <td class="numeric" style="color: var(--color-despesa); opacity: 0.8;">${formatarMoeda(totaisSaidas.prev)}</td>
                    <td class="numeric" style="color: var(--color-despesa); font-weight: 700;">${formatarMoeda(totaisSaidas.total)}</td>
                </tr>
                <tr class="total-row" style="border-top: none;">
                    <td style="text-align: left;">
                        <span class="tipo-badge" style="color: var(--text-primary);">
                            <i class="fa-solid fa-scale-balanced" style="font-size: 10px;"></i> Saldo
                        </span>
                    </td>
                    <td class="numeric" style="font-weight: 700; ${obterEstiloCorSaldo(saldoEf)}">${formatarMoeda(saldoEf)}</td>
                    <td class="numeric" style="font-weight: 700; opacity: 0.8; ${obterEstiloCorSaldo(saldoPrev)}">${formatarMoeda(saldoPrev)}</td>
                    <td class="numeric" style="font-weight: 700; ${obterEstiloCorSaldo(saldoTotal)}">${formatarMoeda(saldoTotal)}</td>
                </tr>
            </tfoot>
        </table>
    `;
    bodyEl.innerHTML = html;
}

function atualizarCardsTipos() {
    const section = document.getElementById("section-cards-tipos");
    if (!section) return;

    const mesAtualNum = new Date().getMonth() + 1; // 1-12
    const isAnoCompleto = mesFiltrado === "Ano Completo";
    const mesAlvo = isAnoCompleto ? MESES_MAPA[mesAtualNum] : mesFiltrado;
    const numMesAlvo = MAPA_REVERSO_MES[mesAlvo] || mesAtualNum;

    const tipos = obterTodosTipos();

    // ----------------------------------------------------
    // CARD 1: Total do mês selecionado (padrão) ou do ano (switch)
    // ----------------------------------------------------
    const labelCardTotal = document.getElementById("label-card-tipo-total");
    const sublabelCardTotal = document.getElementById("sublabel-card-tipo-total");
    const bodyCardTotal = document.getElementById("body-card-tipo-total");
    const iconCardTotal = document.getElementById("icon-card-tipo-total");

    const mesesCardTotal = cardTotalView === "ano"
        ? Array.from({ length: 12 }, (_, i) => i + 1)
        : [numMesAlvo];

    if (iconCardTotal) {
        iconCardTotal.className = cardTotalView === "ano"
            ? "fa-solid fa-calendar-days"
            : "fa-solid fa-calendar-day";
    }

    if (labelCardTotal) {
        labelCardTotal.textContent = cardTotalView === "ano"
            ? `Total Anual (${anoAtivo})`
            : (isAnoCompleto ? `Mês Atual (${mesAlvo})` : `Mês: ${mesAlvo}`);
    }
    if (sublabelCardTotal) {
        sublabelCardTotal.textContent = "Efetivados, previstos e total";
    }

    let totalEntradas = { ef: 0, prev: 0, total: 0 };
    let totalSaidas = { ef: 0, prev: 0, total: 0 };
    const dadosCardTotal = [];

    tipos.forEach((tipo, idx) => {
        let ef = 0;
        let prev = 0;
        dadosPivotados.forEach(row => {
            const t = getTipoFromRow(row).trim();
            if (t.toLowerCase() !== tipo.toLowerCase()) return;
            mesesCardTotal.forEach(m => {
                const dm = row.meses[m] || { valor: 0.0, pago: false };
                const v = parseFloat(dm.valor) || 0.0;
                if (boolValue(dm.pago)) ef += v;
                else prev += v;
            });
        });
        const total = ef + prev;
        const rgb = obterCorTipoRGB(tipo, idx);
        const isReceita = tipo.toLowerCase() === "receita";

        if (isReceita) {
            totalEntradas.ef += ef;
            totalEntradas.prev += prev;
            totalEntradas.total += total;
        } else {
            totalSaidas.ef += ef;
            totalSaidas.prev += prev;
            totalSaidas.total += total;
        }

        dadosCardTotal.push({ tipo, rgb, ef, prev, total, isReceita });
    });

    renderTabelaTipoDetalhe(bodyCardTotal, dadosCardTotal, totalEntradas, totalSaidas);

    // ----------------------------------------------------
    // CARD 2: Média anual efetivada até o mês anterior
    // Regra: se o mês for janeiro, a média é calculada até dezembro do ano anterior
    // ----------------------------------------------------
    const labelCardMediaEfet = document.getElementById("label-card-tipo-media-efetivada");
    const sublabelCardMediaEfet = document.getElementById("sublabel-card-tipo-media-efetivada");
    const bodyCardMediaEfet = document.getElementById("body-card-tipo-media-efetivada");

    const isJaneiro = numMesAlvo === 1;
    let qtdMesesEfet = 0;
    let descricaoPeriodoEfet = "";

    if (isJaneiro) {
        qtdMesesEfet = 12;
        const temDadosAnt = dadosPivotadosAnoAnterior && dadosPivotadosAnoAnterior.length > 0;
        descricaoPeriodoEfet = temDadosAnt
            ? `Ano anterior (${anoAtivo - 1}) • 12 meses`
            : `Ano anterior (${anoAtivo - 1}) • sem lançamentos`;
    } else {
        qtdMesesEfet = numMesAlvo - 1;
        const mesFim = MESES_MAPA[numMesAlvo - 1];
        descricaoPeriodoEfet = qtdMesesEfet === 1
            ? `Janeiro (1 mês)`
            : `Jan a ${mesFim} (${qtdMesesEfet} meses)`;
    }

    if (labelCardMediaEfet) {
        labelCardMediaEfet.textContent = "Média Efetivada";
    }
    if (sublabelCardMediaEfet) {
        sublabelCardMediaEfet.textContent = descricaoPeriodoEfet;
    }

    let mediaEntradasEfet = 0;
    let mediaSaidasEfet = 0;
    const dadosCardMediaEfet = [];

    tipos.forEach((tipo, idx) => {
        let somaEfet = 0;
        if (isJaneiro) {
            if (dadosPivotadosAnoAnterior && dadosPivotadosAnoAnterior.length > 0) {
                dadosPivotadosAnoAnterior.forEach(row => {
                    const t = (row.tipo || '').trim();
                    if (t.toLowerCase() === tipo.toLowerCase()) {
                        for (let m = 1; m <= 12; m++) {
                            const dm = row.meses[m] || { valor: 0.0, pago: false };
                            if (boolValue(dm.pago)) somaEfet += parseFloat(dm.valor) || 0.0;
                        }
                    }
                });
            }
        } else {
            dadosPivotados.forEach(row => {
                const t = getTipoFromRow(row).trim();
                if (t.toLowerCase() === tipo.toLowerCase()) {
                    for (let m = 1; m <= qtdMesesEfet; m++) {
                        const dm = row.meses[m] || { valor: 0.0, pago: false };
                        if (boolValue(dm.pago)) somaEfet += parseFloat(dm.valor) || 0.0;
                    }
                }
            });
        }

        const media = qtdMesesEfet > 0 ? somaEfet / qtdMesesEfet : 0;
        const rgb = obterCorTipoRGB(tipo, idx);
        const isReceita = tipo.toLowerCase() === "receita";

        if (isReceita) {
            mediaEntradasEfet += media;
        } else {
            mediaSaidasEfet += media;
        }

        dadosCardMediaEfet.push({ tipo, rgb, media, isReceita });
    });

    if (bodyCardMediaEfet) {
        const saldoMediaEfet = mediaEntradasEfet - mediaSaidasEfet;
        let html = `
            <table class="card-tipo-table">
                <thead>
                    <tr>
                        <th style="text-align: left;">Tipo</th>
                        <th class="numeric">Média</th>
                    </tr>
                </thead>
                <tbody>
        `;

        dadosCardMediaEfet.forEach(d => {
            html += `
                <tr>
                    <td style="text-align: left;">
                        <span class="tipo-badge">
                            <span class="tipo-badge-dot" style="background-color: rgb(${d.rgb.join(',')});"></span>
                            ${d.tipo}
                        </span>
                    </td>
                    <td class="numeric" style="font-weight: 500;">${formatarMoeda(d.media)}</td>
                </tr>
            `;
        });

        html += `
                </tbody>
                <tfoot>
                    <tr class="total-row">
                        <td style="text-align: left;">
                            <span class="tipo-badge" style="color: var(--color-receita);">
                                <i class="fa-solid fa-arrow-down" style="font-size: 10px;"></i> Entradas
                            </span>
                        </td>
                        <td class="numeric" style="color: var(--color-receita); font-weight: 700;">${formatarMoeda(mediaEntradasEfet)}</td>
                    </tr>
                    <tr class="total-row" style="border-top: none;">
                        <td style="text-align: left;">
                            <span class="tipo-badge" style="color: var(--color-despesa);">
                                <i class="fa-solid fa-arrow-up" style="font-size: 10px;"></i> Saídas
                            </span>
                        </td>
                        <td class="numeric" style="color: var(--color-despesa); font-weight: 700;">${formatarMoeda(mediaSaidasEfet)}</td>
                    </tr>
                    <tr class="total-row" style="border-top: none;">
                        <td style="text-align: left;">
                            <span class="tipo-badge" style="color: var(--text-primary);">
                                <i class="fa-solid fa-scale-balanced" style="font-size: 10px;"></i> Saldo
                            </span>
                        </td>
                        <td class="numeric" style="font-weight: 700; ${obterEstiloCorSaldo(saldoMediaEfet)}">${formatarMoeda(saldoMediaEfet)}</td>
                    </tr>
                </tfoot>
            </table>
        `;
        bodyCardMediaEfet.innerHTML = html;
    }

    // ----------------------------------------------------
    // CARD 3: Média prevista para os meses seguintes
    // Meses seguintes: (numMesAlvo + 1) até 12
    // ----------------------------------------------------
    const labelCardMediaPrev = document.getElementById("label-card-tipo-media-prevista");
    const sublabelCardMediaPrev = document.getElementById("sublabel-card-tipo-media-prevista");
    const bodyCardMediaPrev = document.getElementById("body-card-tipo-media-prevista");

    const isDezembro = numMesAlvo === 12;
    const qtdMesesPrevistos = isDezembro ? 0 : 12 - numMesAlvo;
    let descricaoPeriodoPrev = "";

    if (isDezembro) {
        descricaoPeriodoPrev = "Dezembro (sem meses seguintes no ano)";
    } else {
        const mesInicio = MESES_MAPA[numMesAlvo + 1];
        descricaoPeriodoPrev = qtdMesesPrevistos === 1
            ? `${mesInicio} (1 mês restante)`
            : `${mesInicio} a Dez (${qtdMesesPrevistos} meses)`;
    }

    if (labelCardMediaPrev) {
        labelCardMediaPrev.textContent = "Média Prevista";
    }
    if (sublabelCardMediaPrev) {
        sublabelCardMediaPrev.textContent = descricaoPeriodoPrev;
    }

    let mediaEntradasPrev = 0;
    let mediaSaidasPrev = 0;
    const dadosCardMediaPrev = [];

    tipos.forEach((tipo, idx) => {
        let somaPrev = 0;
        if (!isDezembro) {
            dadosPivotados.forEach(row => {
                const t = getTipoFromRow(row).trim();
                if (t.toLowerCase() === tipo.toLowerCase()) {
                    for (let m = numMesAlvo + 1; m <= 12; m++) {
                        const dm = row.meses[m] || { valor: 0.0, pago: false };
                        if (!boolValue(dm.pago)) {
                            somaPrev += parseFloat(dm.valor) || 0.0;
                        }
                    }
                }
            });
        }

        const media = qtdMesesPrevistos > 0 ? somaPrev / qtdMesesPrevistos : 0;
        const rgb = obterCorTipoRGB(tipo, idx);
        const isReceita = tipo.toLowerCase() === "receita";

        if (isReceita) {
            mediaEntradasPrev += media;
        } else {
            mediaSaidasPrev += media;
        }

        dadosCardMediaPrev.push({ tipo, rgb, media, isReceita });
    });

    if (bodyCardMediaPrev) {
        const saldoMediaPrev = mediaEntradasPrev - mediaSaidasPrev;
        let html = `
            <table class="card-tipo-table">
                <thead>
                    <tr>
                        <th style="text-align: left;">Tipo</th>
                        <th class="numeric">Média</th>
                    </tr>
                </thead>
                <tbody>
        `;

        dadosCardMediaPrev.forEach(d => {
            html += `
                <tr>
                    <td style="text-align: left;">
                        <span class="tipo-badge">
                            <span class="tipo-badge-dot" style="background-color: rgb(${d.rgb.join(',')});"></span>
                            ${d.tipo}
                        </span>
                    </td>
                    <td class="numeric" style="font-weight: 500;">${isDezembro ? "—" : formatarMoeda(d.media)}</td>
                </tr>
            `;
        });

        html += `
                </tbody>
                <tfoot>
                    <tr class="total-row">
                        <td style="text-align: left;">
                            <span class="tipo-badge" style="color: var(--color-receita);">
                                <i class="fa-solid fa-arrow-down" style="font-size: 10px;"></i> Entradas
                            </span>
                        </td>
                        <td class="numeric" style="color: var(--color-receita); font-weight: 700;">${isDezembro ? "—" : formatarMoeda(mediaEntradasPrev)}</td>
                    </tr>
                    <tr class="total-row" style="border-top: none;">
                        <td style="text-align: left;">
                            <span class="tipo-badge" style="color: var(--color-despesa);">
                                <i class="fa-solid fa-arrow-up" style="font-size: 10px;"></i> Saídas
                            </span>
                        </td>
                        <td class="numeric" style="color: var(--color-despesa); font-weight: 700;">${isDezembro ? "—" : formatarMoeda(mediaSaidasPrev)}</td>
                    </tr>
                    <tr class="total-row" style="border-top: none;">
                        <td style="text-align: left;">
                            <span class="tipo-badge" style="color: var(--text-primary);">
                                <i class="fa-solid fa-scale-balanced" style="font-size: 10px;"></i> Saldo
                            </span>
                        </td>
                        <td class="numeric" style="font-weight: 700; ${isDezembro ? '' : obterEstiloCorSaldo(saldoMediaPrev)}">${isDezembro ? "—" : formatarMoeda(saldoMediaPrev)}</td>
                    </tr>
                </tfoot>
            </table>
        `;
        bodyCardMediaPrev.innerHTML = html;
    }
}

function atualizarGraficoMensal(transacoes) {
    const canvas = document.getElementById('chart-mensal');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const mesesAbreviados = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

    // Agrupa os lançamentos por tipo. Entradas e Saídas formam duas barras
    // empilhadas por mês; dentro de cada barra, cada tipo é um segmento.
    const tiposOrdenados = obterTodosTipos();
    const gruposPorTipo = new Map();

    function obterOrdemTipo(tipo) {
        const idx = tiposOrdenados.findIndex(t => t.toLowerCase() === tipo.toLowerCase());
        return idx === -1 ? 999 : idx;
    }

    function obterGrupo(tipoOriginal) {
        const tipo = tipoOriginal.trim();
        const chave = tipo.toLowerCase();
        if (gruposPorTipo.has(chave)) return gruposPorTipo.get(chave);

        const ordem = obterOrdemTipo(tipo);
        const grupo = {
            tipo,
            rgb: obterCorTipoRGB(tipo, ordem === 999 ? gruposPorTipo.size : ordem),
            fluxo: chave === "receita" ? "Entradas" : "Saídas",
            efetivado: Array(12).fill(0),
            previsto: Array(12).fill(0)
        };
        gruposPorTipo.set(chave, grupo);
        return grupo;
    }

    transacoes.forEach(t => {
        const tipo = (t.tipo || '').trim();
        if (!tipo) return;

        const idxMes = t.mes - 1;
        if (idxMes < 0 || idxMes > 11) return;

        const valor = parseFloat(t.valor) || 0.0;
        const pago = boolValue(t.pago);

        // Todo lançamento compõe o gráfico: pagos formam o efetivado e os
        // demais o previsto, inclusive em meses passados. Descartar os não
        // pagos de meses passados criava meses zerados e distorcia as linhas
        // de média/mediana anuais.
        const grupo = obterGrupo(tipo);
        if (pago) grupo.efetivado[idxMes] += valor;
        else grupo.previsto[idxMes] += valor;
    });

    // Entradas primeiro; depois os demais tipos na ordem padrão
    const grupos = Array.from(gruposPorTipo.values()).sort((a, b) => {
        if (a.fluxo !== b.fluxo) return a.fluxo === "Entradas" ? -1 : 1;
        const ordemA = obterOrdemTipo(a.tipo);
        const ordemB = obterOrdemTipo(b.tipo);
        if (ordemA !== ordemB) return ordemA - ordemB;
        return a.tipo.localeCompare(b.tipo);
    });

    // Média mensal das Entradas (soma de todos os tipos empilhados)
    const valoresEntradas = [];
    for (let m = 0; m < 12; m += 1) {
        valoresEntradas.push(
            grupos
                .filter(g => g.fluxo === "Entradas")
                .reduce((soma, g) => soma + g.efetivado[m] + g.previsto[m], 0)
        );
    }
    const mediaEntradas = calcularMediaTipo(valoresEntradas, tipoMediaMensal);

    const datasets = [];

    grupos.forEach(grupo => {
        const rgb = grupo.rgb;
        const corEfetivado = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 1.0)`;
        const corPrevisto = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.35)`;
        const stack = grupo.fluxo.toLowerCase();

        datasets.push({
            type: 'bar',
            label: `${grupo.tipo} (Efetivado)`,
            data: grupo.efetivado,
            backgroundColor: corEfetivado,
            borderColor: corEfetivado,
            borderWidth: 1,
            stack: stack,
            barPercentage: 0.8,
            categoryPercentage: 0.8,
            _tipo: grupo.tipo
        });

        datasets.push({
            type: 'bar',
            label: `${grupo.tipo} (Previsto)`,
            data: grupo.previsto,
            backgroundColor: corPrevisto,
            borderColor: corEfetivado,
            borderWidth: 1,
            borderDash: [2, 2],
            stack: stack,
            barPercentage: 0.8,
            categoryPercentage: 0.8,
            _tipo: grupo.tipo
        });
    });

    // Linha de média apenas das Entradas
    if (grupos.some(g => g.fluxo === "Entradas")) {
        const rgb = obterCorTipoRGB("Entradas", 0);
        datasets.push({
            type: 'line',
            label: `${MEDIA_LABELS[tipoMediaMensal] || "Média Anual"} Entradas`,
            data: Array(12).fill(mediaEntradas),
            borderColor: `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 1.0)`,
            borderWidth: 2,
            borderDash: [5, 5],
            fill: false,
            pointRadius: 0,
            pointHitRadius: 0,
            order: -1
        });
    }

    if (chartMensalInstancia) {
        chartMensalInstancia.destroy();
    }

    chartMensalInstancia = new Chart(ctx, {
        data: {
            labels: mesesAbreviados,
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        color: corTextoTema(),
                        font: { family: 'system-ui, sans-serif', size: 12 },
                        generateLabels: function(chart) {
                            const original = Chart.defaults.plugins.legend.labels.generateLabels(chart);
                            return original
                                .filter(item => !item.text.includes('(Previsto)'))
                                .map(item => {
                                    if (item.text.includes(' (Efetivado)')) {
                                        item.text = item.text.replace(' (Efetivado)', '');
                                    }
                                    return item;
                                });
                        }
                    },
                    onClick: function(e, legendItem, legend) {
                        const chart = legend.chart;
                        const index = legendItem.datasetIndex;
                        const dataset = chart.data.datasets[index];
                        const destino = !chart.isDatasetVisible(index);

                        if (dataset && dataset._tipo) {
                            // Liga/desliga juntos o efetivado e o previsto do mesmo tipo
                            chart.data.datasets.forEach((d, i) => {
                                if (d._tipo === dataset._tipo) chart.setDatasetVisibility(i, destino);
                            });
                        } else {
                            chart.setDatasetVisibility(index, destino);
                        }
                        chart.update();
                    }
                },
                tooltip: {
                    mode: 'x',
                    intersect: false,
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) label += ': ';
                            if (context.parsed.y !== null) {
                                label += new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(context.parsed.y);
                            }
                            return label;
                        }
                    }
                }
            },
            scales: {
                x: {
                    stacked: true,
                    grid: { color: 'rgba(128, 128, 128, 0.15)' },
                    ticks: { color: corTextoSecundarioTema(), font: { family: 'system-ui, sans-serif' } }
                },
                y: {
                    stacked: true,
                    grid: { color: 'rgba(128, 128, 128, 0.15)' },
                    ticks: {
                        color: corTextoSecundarioTema(),
                        font: { family: 'system-ui, sans-serif' },
                        callback: function(value) {
                            return 'R$ ' + value.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
                        }
                    }
                }
            }
        }
    });
}

function atualizarGraficosDetalhamento(transacoes, tipoSelecionado, apenasPagos, mesFiltrado) {
    const canvasRosca = document.getElementById('chart-rosca');
    const canvasBarrasH = document.getElementById('chart-barras-h');
    if (!canvasRosca || !canvasBarrasH) return;

    const ctxRosca = canvasRosca.getContext('2d');
    const ctxBarrasH = canvasBarrasH.getContext('2d');
    const numMesFiltrado = MAPA_REVERSO_MES[mesFiltrado] || null;

    const transacoesFiltradas = transacoes.filter(t => {
        const tipoT = t.tipo.trim().charAt(0).toUpperCase() + t.tipo.trim().slice(1).toLowerCase();
        const tipoS = tipoSelecionado.trim().charAt(0).toUpperCase() + tipoSelecionado.trim().slice(1).toLowerCase();
        if (tipoT !== tipoS) return false;
        if (numMesFiltrado !== null && t.mes !== numMesFiltrado) return false;
        if (apenasPagos && !boolValue(t.pago)) return false;
        return true;
    });

    const categoriaSomas = {};
    transacoesFiltradas.forEach(t => {
        const cat = t.categoria.trim() || "Sem Categoria";
        const valor = parseFloat(t.valor) || 0.0;
        categoriaSomas[cat] = (categoriaSomas[cat] || 0) + valor;
    });

    const itemSomas = {};
    transacoesFiltradas.forEach(t => {
        const item = t.item.trim() || "Sem Nome";
        const valor = parseFloat(t.valor) || 0.0;
        itemSomas[item] = (itemSomas[item] || 0) + valor;
    });

    const categoriasOrdenadas = Object.entries(categoriaSomas)
        .sort((a, b) => b[1] - a[1]);
    const labelsCategorias = categoriasOrdenadas.map(i => i[0]);
    const valoresCategorias = categoriasOrdenadas.map(i => i[1]);
    const itensOrdenados = Object.entries(itemSomas)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15);
    const labelsItens = itensOrdenados.map(i => i[0]);
    const valoresItens = itensOrdenados.map(i => i[1]);
    const rgbBase = obterCorTipoRGB(tipoSelecionado);

    if (chartRoscaInstancia) chartRoscaInstancia.destroy();
    if (chartBarrasHInstancia) chartBarrasHInstancia.destroy();

    if (valoresCategorias.length === 0) return;

    const backgroundColorsRosca = gerarCoresCategoriasDistintas(rgbBase, labelsCategorias.length);
    const mapaCoresCategorias = {};
    labelsCategorias.forEach((cat, idx) => {
        mapaCoresCategorias[cat] = backgroundColorsRosca[idx];
    });

    // Plugin pré-atentivo: exibe a porcentagem apenas no final da maior barra (índice 0)
    const maxValRosca = valoresCategorias[0] || 0;
    const barLabelsRoscaPlugin = {
        id: 'barLabelsRosca',
        afterDatasetsDraw(chart) {
            const { ctx } = chart;
            const meta = chart.getDatasetMeta(0);
            if (!meta || !meta.data || !meta.data[0]) return;
            const total = valoresCategorias.reduce((sum, v) => sum + (typeof v === 'number' ? v : 0), 0);
            if (!total) return;

            const bar = meta.data[0];
            const val = valoresCategorias[0];
            if (val === undefined || val === null || val <= 0) return;

            const pct = ((val / total) * 100).toFixed(1) + '%';
            ctx.save();
            ctx.font = '600 11px system-ui, sans-serif';
            ctx.fillStyle = corTextoTema();
            ctx.textBaseline = 'middle';
            ctx.fillText(pct, bar.x + 8, bar.y);
            ctx.restore();
        }
    };

    chartRoscaInstancia = new Chart(ctxRosca, {
        type: 'bar',
        data: {
            labels: labelsCategorias,
            datasets: [{
                data: valoresCategorias,
                backgroundColor: backgroundColorsRosca,
                borderColor: backgroundColorsRosca,
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            layout: {
                padding: { right: 24 }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const val = context.parsed.x;
                            const total = context.dataset.data.reduce((sum, dataValue) => sum + (typeof dataValue === 'number' ? dataValue : 0), 0);
                            const percent = total ? (val / total) * 100 : 0;
                            return ' ' + new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val) + ' (' + percent.toFixed(1) + '%)';
                        }
                    }
                }
            },
            scales: {
                x: {
                    display: false,
                    max: maxValRosca ? maxValRosca * 1.25 : undefined
                },
                y: {
                    grid: { display: false },
                    ticks: { color: corTextoTema(), font: { family: 'system-ui, sans-serif', size: 12 } }
                }
            }
        },
        plugins: [barLabelsRoscaPlugin]
    });

    const coresBarrasH = labelsItens.map(itemLabel => {
        const transacaoDoItem = transacoesFiltradas.find(t => (t.item.trim() || "Sem Nome") === itemLabel);
        const categoriaDoItem = transacaoDoItem ? (transacaoDoItem.categoria.trim() || "Sem Categoria") : null;
        if (categoriaDoItem && mapaCoresCategorias[categoriaDoItem]) {
            return mapaCoresCategorias[categoriaDoItem];
        }
        return `rgba(${rgbBase[0]}, ${rgbBase[1]}, ${rgbBase[2]}, 0.85)`;
    });

    // Plugin pré-atentivo: exibe a porcentagem apenas no final da maior barra do ranking (índice 0)
    const maxValItens = valoresItens[0] || 0;
    const barLabelsBarrasHPlugin = {
        id: 'barLabelsBarrasH',
        afterDatasetsDraw(chart) {
            const { ctx } = chart;
            const meta = chart.getDatasetMeta(0);
            if (!meta || !meta.data || !meta.data[0]) return;
            const total = valoresItens.reduce((sum, v) => sum + (typeof v === 'number' ? v : 0), 0);
            if (!total) return;

            const bar = meta.data[0];
            const val = valoresItens[0];
            if (val === undefined || val === null || val <= 0) return;

            const pct = ((val / total) * 100).toFixed(1) + '%';
            ctx.save();
            ctx.font = '600 11px system-ui, sans-serif';
            ctx.fillStyle = corTextoTema();
            ctx.textBaseline = 'middle';
            ctx.fillText(pct, bar.x + 8, bar.y);
            ctx.restore();
        }
    };

    chartBarrasHInstancia = new Chart(ctxBarrasH, {
        type: 'bar',
        data: {
            labels: labelsItens,
            datasets: [{
                data: valoresItens,
                backgroundColor: coresBarrasH,
                borderColor: coresBarrasH,
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            layout: {
                padding: { right: 24 }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const value = context.parsed.x;
                            const total = context.dataset.data.reduce((sum, dataValue) => sum + (typeof dataValue === 'number' ? dataValue : 0), 0);
                            const percent = total ? (value / total) * 100 : 0;
                            return ' ' + new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value) + ' (' + percent.toFixed(1) + '%)';
                        }
                    }
                }
            },
            scales: {
                x: {
                    display: false,
                    max: maxValItens ? maxValItens * 1.25 : undefined
                },
                y: {
                    grid: { display: false },
                    ticks: { color: corTextoTema(), font: { family: 'system-ui, sans-serif', size: 12 } }
                }
            }
        },
        plugins: [barLabelsBarrasHPlugin]
    });
}

// --- Investimentos (ex investments.js) ---
let investmentPortfolio = null;
let investmentDeviationChart = null;
let investmentSuggestions = [];

// Visão do card principal da carteira: "evolucao" (padrão) ou "yield"
let carteiraViewMode = "evolucao";

const GROUP_COLORS = [
    "#0072b2", "#d55e00", "#009e73", "#e69f00",
    "#56b4e9", "#cc79a7", "#f0e442", "#999999"
];

function initInvestments() {
    if (!document.getElementById("tab-carteira")) return;

    const uploadInput = document.getElementById("btn-inv-upload");
    const uploadTrigger = document.getElementById("btn-inv-upload-trigger");
    const refreshButton = document.getElementById("btn-inv-refresh");
    const downloadButton = document.getElementById("btn-inv-download");
    const contributionValue = document.getElementById("inv-contribution-value");
    const contributionAssets = document.getElementById("inv-contribution-assets");
    const confirmCheck = document.getElementById("inv-confirm-check");
    const confirmButton = document.getElementById("btn-inv-confirm");

    if (uploadTrigger && uploadInput) uploadTrigger.addEventListener("click", () => uploadInput.click());
    if (uploadInput) {
        uploadInput.addEventListener("change", (e) => {
            if (e.target.files && e.target.files[0]) uploadInvestments(e.target.files[0]);
        });
    }
    if (refreshButton) refreshButton.addEventListener("click", () => {
        carregarInvestments();
        carregarEvolucao();
    });
    if (downloadButton) downloadButton.addEventListener("click", downloadInvestments);
    if (contributionValue) contributionValue.addEventListener("input", renderInvestmentSuggestions);
    if (contributionAssets) contributionAssets.addEventListener("input", renderInvestmentSuggestions);
    if (confirmCheck && confirmButton) {
        confirmCheck.addEventListener("change", () => {
            confirmButton.disabled = !confirmCheck.checked || investmentSuggestions.length === 0;
        });
    }
    if (confirmButton) confirmButton.addEventListener("click", confirmInvestmentContribution);

    window.onInvestmentTabActivated = () => {
        if (!investmentPortfolio) {
            carregarInvestments().then(() => {
                carregarEvolucao();
                // Se não tem ativos, redireciona para gerenciamento na primeira vez
                if (investmentPortfolio && (!investmentPortfolio.assets || investmentPortfolio.assets.length === 0)) {
                    const firstTime = localStorage.getItem('carteira_first_visit');
                    if (!firstTime) {
                        localStorage.setItem('carteira_first_visit', '1');
                        ativarAba('tab-carteira-gerenciar');
                    }
                }
            });
        } else {
            // Mantém o gráfico de evolução atualizado (o upsert diário ocorre no /portfolio)
            carregarEvolucao();
            if (carteiraViewMode === "yield") renderizarYieldCarteira();
            // Verifica se está vazio e redireciona
            if (!investmentPortfolio.assets || investmentPortfolio.assets.length === 0) {
                const firstTime = localStorage.getItem('carteira_first_visit');
                if (!firstTime) {
                    localStorage.setItem('carteira_first_visit', '1');
                    ativarAba('tab-carteira-gerenciar');
                }
            }
        }
    };

    configurarFiltrosEvolucao();
    configurarSwitchCarteira();
}

async function carregarInvestments() {
    exibirLoading(true);
    try {
        const resp = await fetch("/api/investments/portfolio");
        if (resp.status === 401) {
            realizarLogout();
            return;
        }
        if (!resp.ok) throw new Error("Falha ao carregar carteira");

        investmentPortfolio = await resp.json();
        renderInvestmentPortfolio();
        renderInvestmentSuggestions();
        return investmentPortfolio;
    } catch (e) {
        console.error(e);
        alert("Não foi possível carregar a carteira de investimento.");
    } finally {
        exibirLoading(false);
    }
}

function renderInvestmentPortfolio() {
    const assets = investmentPortfolio?.assets || [];
    const metrics = investmentPortfolio?.metrics || {};
    setText("inv-total", formatarMoeda(metrics.portfolio_total || 0));
    setText("inv-assets-count", String(metrics.asset_count || 0));
    setText("inv-target-sum", `${formatNumber(metrics.target_sum || 0, 2)}%`);

    // Rendimento da carteira
    const yieldEl = document.getElementById("inv-total-yield");
    if (yieldEl) {
        const portfolioYield = metrics.portfolio_yield;
        if (portfolioYield !== null && portfolioYield !== undefined) {
            const signal = portfolioYield >= 0 ? "+" : "";
            const seta = portfolioYield >= 0 ? "▲ " : "▼ ";
            yieldEl.textContent = `${seta}${signal}${formatNumber(portfolioYield, 2)}%`;
            yieldEl.style.color = portfolioYield >= 0 ? "var(--color-receita, #009e73)" : "var(--color-despesa, #d55e00)";
            yieldEl.title = `Custo total: ${formatarMoeda(metrics.total_cost || 0)}`;
        } else {
            yieldEl.textContent = "";
        }
    }

    // Delta latest: variação em relação à última consulta do dia anterior
    const deltaLatestEl = document.getElementById("inv-total-delta-latest");
    if (deltaLatestEl) {
        const deltaLatest = metrics.metric_delta_latest;
        const lastDate = metrics.last_query_date;

        if (deltaLatest !== null && deltaLatest !== undefined && lastDate) {
            const d = new Date(lastDate);
            const dataRef = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
            const signal = deltaLatest >= 0 ? "+" : "";
            const seta = deltaLatest >= 0 ? "▲ " : "▼ ";
            deltaLatestEl.textContent = `${seta}${signal}${formatNumber(deltaLatest, 2)}% (vs. ${dataRef})`;
            deltaLatestEl.style.color = deltaLatest >= 0 ? "var(--color-receita, #009e73)" : "var(--color-despesa, #d55e00)";
            deltaLatestEl.title = `Última consulta do dia anterior: ${d.toLocaleString("pt-BR")}`;
            if (yieldEl) {
                yieldEl.title += ` | Última consulta do dia anterior: ${d.toLocaleString("pt-BR")}`;
            }
        } else {
            deltaLatestEl.textContent = "Sem consulta anterior";
            deltaLatestEl.style.color = "var(--text-secondary)";
            deltaLatestEl.title = "O percentual (vs. anterior) é exibido quando há uma consulta anterior registrada.";
        }
    }

    const updatedAt = investmentPortfolio?.last_updated ? new Date(investmentPortfolio.last_updated) : null;
    setText("inv-last-updated", updatedAt ? `Última consulta: ${updatedAt.toLocaleString("pt-BR")}` : "Cotações ainda não carregadas.");

    const tbody = document.getElementById("inv-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!assets.length) {
        renderEmptyRow(tbody, 10, "Importe um CSV para iniciar a carteira.");
        renderDeviationChart([]);
        if (carteiraViewMode === "yield") renderizarYieldCarteira();
        return;
    }

    assets.forEach(asset => {
        const tr = document.createElement("tr");
        tr.style.setProperty("--group-color", colorForGroup(asset.group));
        appendCell(tr, asset.ticker, "", true);
        tr.lastChild.innerHTML = "";
        const ticker = document.createElement("span");
        ticker.className = "ticker-pill";
        ticker.textContent = asset.ticker;
        tr.lastChild.appendChild(ticker);
        appendCell(tr, asset.company);
        appendCell(tr, asset.quantity, "numeric");
        appendCell(tr, formatarMoeda(asset.price || 0), "numeric");
        appendCell(tr, formatarMoeda(asset.total || 0), "numeric");
        appendCell(tr, `${formatNumber(asset.target || 0, 2)}%`, "numeric");
        appendCell(tr, `${formatNumber(asset.current_percent || 0, 2)}%`, "numeric");
        const devSignal = (asset.deviation || 0) >= 0 ? "+" : "";
        const devSeta = (asset.deviation || 0) >= 0 ? "▲ " : "▼ ";
        appendCell(tr, `${devSeta}${devSignal}${formatNumber(asset.deviation || 0, 2)}%`, `numeric ${asset.deviation < 0 ? "deviation-negative" : "deviation-positive"}`);
        appendCell(tr, asset.sector || "-");
        appendCell(tr, asset.group || "-");
        tbody.appendChild(tr);
    });

    renderDeviationChart(assets);
    if (carteiraViewMode === "yield") renderizarYieldCarteira();
}

function renderDeviationChart(assets) {
    const canvas = document.getElementById("inv-deviation-chart");
    if (!canvas || typeof Chart === "undefined") return;

    const labels = assets.map(asset => asset.ticker);
    const values = assets.map(asset => asset.deviation || 0);
    const colors = assets.map(asset => colorForGroup(asset.group));
    const textColor = getComputedStyle(document.body).getPropertyValue("--text-secondary").trim() || "#9090a2";
    const gridColor = getComputedStyle(document.body).getPropertyValue("--border-color").trim() || "rgba(255,255,255,.08)";

    // Zonas de fundo pré-atentivas: Subalocado (esquerda) vs Sobrealocado (direita)
    const backgroundZonesPlugin = {
        id: "backgroundZones",
        beforeDraw(chart) {
            const { ctx, chartArea, scales } = chart;
            const xScale = scales.x;
            if (!chartArea || !xScale) return;
            const x0 = xScale.getPixelForValue(0);

            ctx.save();
            // Região à esquerda do zero (Subalocado - precisa de aporte)
            if (x0 > chartArea.left) {
                ctx.fillStyle = "rgba(0, 114, 178, 0.06)";
                ctx.fillRect(chartArea.left, chartArea.top, x0 - chartArea.left, chartArea.height);
            }

            // Região à direita do zero (Sobrealocado - aguardar)
            if (x0 < chartArea.right) {
                ctx.fillStyle = "rgba(213, 94, 0, 0.05)";
                ctx.fillRect(x0, chartArea.top, chartArea.right - x0, chartArea.height);
            }
            ctx.restore();
        }
    };

    const zeroLinePlugin = {
        id: "zeroLine",
        afterDatasetsDraw(chart) {
            const xScale = chart.scales.x;
            const yScale = chart.scales.y;
            if (!xScale || !yScale) return;
            const x = xScale.getPixelForValue(0);
            const ctx = chart.ctx;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(x, yScale.top);
            ctx.lineTo(x, yScale.bottom);
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.strokeStyle = "var(--text-secondary, #95a5a6)";
            ctx.stroke();
            ctx.restore();
        }
    };

    if (investmentDeviationChart) investmentDeviationChart.destroy();
    investmentDeviationChart = new Chart(canvas, {
        type: "bar",
        data: {
            labels,
            datasets: [{
                label: "Desvio",
                data: values,
                backgroundColor: colors,
                borderWidth: 0
            }]
        },
        options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (ctx) => `Desvio: ${formatNumber(ctx.parsed.x, 2)}%`
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: gridColor },
                    ticks: { color: textColor, callback: (value) => `${value}%` }
                },
                y: {
                    grid: { color: "transparent" },
                    ticks: { color: textColor }
                }
            }
        },
        plugins: [backgroundZonesPlugin, zeroLinePlugin]
    });
}

function renderInvestmentSuggestions() {
    const assets = investmentPortfolio?.assets || [];
    const tbody = document.getElementById("inv-suggestion-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";
    investmentSuggestions = [];

    if (!assets.length) {
        renderEmptyRow(tbody, 5, "Sem ativos para sugerir aporte.");
        updateSuggestionTotals(0, getContributionValue());
        updateConfirmState();
        return;
    }

    const contributionValue = getContributionValue();
    const assetsCountInput = document.getElementById("inv-contribution-assets");
    const assetCount = Math.max(1, Math.min(parseInt(assetsCountInput?.value || "1", 10), assets.length));
    const candidates = assets.filter(asset => (asset.price || 0) > 0).slice(0, assetCount);
    const valuePerAsset = candidates.length ? contributionValue / candidates.length : 0;

    candidates.forEach(asset => {
        const quantity = Math.max(0, Math.floor(valuePerAsset / asset.price));
        investmentSuggestions.push({
            ticker: asset.ticker,
            price: asset.price,
            currentQuantity: asset.quantity,
            target: asset.target,
            quantity,
        });
    });

    investmentSuggestions.forEach((suggestion, index) => {
        const tr = document.createElement("tr");
        const asset = assets.find(item => item.ticker === suggestion.ticker);
        tr.style.setProperty("--group-color", colorForGroup(asset?.group || ""));
        appendCell(tr, suggestion.ticker);
        appendCell(tr, formatarMoeda(suggestion.price), "numeric");

        const quantityCell = document.createElement("td");
        quantityCell.className = "numeric";
        const input = document.createElement("input");
        input.type = "number";
        input.min = "0";
        input.step = "1";
        input.value = String(suggestion.quantity);
        input.addEventListener("input", () => {
            investmentSuggestions[index].quantity = Math.max(0, parseInt(input.value || "0", 10));
            refreshSuggestionRows();
        });
        quantityCell.appendChild(input);
        tr.appendChild(quantityCell);

        appendCell(tr, "", "numeric suggestion-subtotal");
        appendCell(tr, "", "numeric suggestion-new-deviation");
        tbody.appendChild(tr);
    });

    refreshSuggestionRows();
}

function refreshSuggestionRows() {
    const assets = investmentPortfolio?.assets || [];
    const rows = document.querySelectorAll("#inv-suggestion-tbody tr");
    const currentTotal = assets.reduce((sum, asset) => sum + (asset.total || 0), 0);
    const suggestedTotal = investmentSuggestions.reduce((sum, item) => sum + item.quantity * item.price, 0);
    const newPortfolioTotal = currentTotal + suggestedTotal;

    rows.forEach((row, index) => {
        const suggestion = investmentSuggestions[index];
        const asset = assets.find(item => item.ticker === suggestion.ticker);
        const subtotal = suggestion.quantity * suggestion.price;
        const newAssetTotal = ((asset?.quantity || 0) + suggestion.quantity) * suggestion.price;
        const newPercent = newPortfolioTotal > 0 ? (newAssetTotal / newPortfolioTotal) * 100 : 0;
        const newDeviation = newPercent - (asset?.target || 0);
        row.querySelector(".suggestion-subtotal").textContent = formatarMoeda(subtotal);
        const deviationCell = row.querySelector(".suggestion-new-deviation");
        deviationCell.textContent = `${formatNumber(newDeviation, 2)}%`;
        deviationCell.classList.toggle("deviation-negative", newDeviation < 0);
        deviationCell.classList.toggle("deviation-positive", newDeviation >= 0);
    });

    updateSuggestionTotals(suggestedTotal, getContributionValue() - suggestedTotal);
    updateConfirmState();
}

async function confirmInvestmentContribution() {
    const purchases = investmentSuggestions
        .filter(item => item.quantity > 0)
        .map(item => ({ ticker: item.ticker, quantity: item.quantity, purchase_price: item.price }));

    if (!purchases.length) {
        alert("Informe ao menos uma cota para confirmar o aporte.");
        return;
    }

    exibirLoading(true);
    try {
        const resp = await fetch("/api/investments/contribution", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ purchases })
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || "Falha ao confirmar aporte.");
        alert(data.message || "Aporte confirmado.");
        document.getElementById("inv-confirm-check").checked = false;
        await carregarInvestments();
        carregarEvolucao();
    } catch (e) {
        console.error(e);
        alert(e.message || "Não foi possível confirmar o aporte.");
    } finally {
        exibirLoading(false);
    }
}

async function uploadInvestments(file) {
    if (!confirm("A importação removerá os dados atuais da carteira de investimento e substituirá pelo CSV selecionado. Deseja continuar?")) {
        document.getElementById("btn-inv-upload").value = "";
        return;
    }

    const fd = new FormData();
    fd.append("file", file);
    exibirLoading(true);
    try {
        const resp = await fetch("/api/investments/upload", {
            method: "POST",
            body: fd
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || "Falha na importação.");
        alert(data.message || "Carteira importada.");
        await carregarInvestments();
        carregarEvolucao();
    } catch (e) {
        console.error(e);
        alert(e.message || "Não foi possível importar a carteira.");
    } finally {
        document.getElementById("btn-inv-upload").value = "";
        exibirLoading(false);
    }
}

async function downloadInvestments() {
    exibirLoading(true);
    try {
        const response = await fetch("/api/investments/download");
        if (!response.ok) throw new Error("Falha na exportação.");
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "carteira.csv";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    } catch (e) {
        console.error(e);
        alert("Não foi possível exportar a carteira.");
    } finally {
        exibirLoading(false);
    }
}

function updateSuggestionTotals(total, leftover) {
    setText("inv-suggested-total", formatarMoeda(total));
    setText("inv-suggested-leftover", formatarMoeda(leftover));
}

function updateConfirmState() {
    const confirmCheck = document.getElementById("inv-confirm-check");
    const confirmButton = document.getElementById("btn-inv-confirm");
    if (!confirmCheck || !confirmButton) return;
    const hasPurchases = investmentSuggestions.some(item => item.quantity > 0);
    confirmButton.disabled = !confirmCheck.checked || !hasPurchases;
}

function getContributionValue() {
    return Math.max(0, parseFloat(document.getElementById("inv-contribution-value")?.value || "0"));
}

function appendCell(row, value, className = "") {
    const td = document.createElement("td");
    if (className) td.className = className;
    td.textContent = value;
    row.appendChild(td);
}

function renderEmptyRow(tbody, colSpan, message) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = colSpan;
    td.textContent = message;
    td.style.textAlign = "center";
    td.style.color = "var(--text-secondary)";
    tr.appendChild(td);
    tbody.appendChild(tr);
}

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

function formatNumber(value, digits = 2) {
    return new Intl.NumberFormat("pt-BR", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
    }).format(value || 0);
}

function colorForGroup(group) {
    const text = String(group || "Sem grupo");
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) {
        hash = ((hash << 5) - hash) + text.charCodeAt(i);
        hash |= 0;
    }
    return GROUP_COLORS[Math.abs(hash) % GROUP_COLORS.length];
}

// ===================================================================
// Evolução da Carteira (histórico diário: 1 ponto por dia)
// ===================================================================

let chartEvolucaoInstancia = null;
let evolucaoData = [];
let evolucaoPeriodo = "12";

async function carregarEvolucao() {
    try {
        const resp = await fetch("/api/investments/history");
        if (!resp.ok) return;
        evolucaoData = await resp.json();
        renderizarEvolucao();
    } catch (e) {
        console.error("Erro ao carregar evolução da carteira:", e);
    }
}

function renderizarEvolucao() {
    // O canvas fica oculto quando a visão de yield está ativa
    if (carteiraViewMode !== "evolucao") return;

    const canvas = document.getElementById("chart-evolucao");
    if (!canvas || typeof Chart === "undefined") return;

    const ctx = canvas.getContext("2d");

    if (chartEvolucaoInstancia) {
        chartEvolucaoInstancia.destroy();
        chartEvolucaoInstancia = null;
    }

    let dados = evolucaoData || [];
    if (evolucaoPeriodo !== "all") {
        const meses = parseInt(evolucaoPeriodo, 10) || 0;
        const limite = new Date();
        limite.setMonth(limite.getMonth() - meses);
        dados = dados.filter(d => new Date(d.recorded_at) >= limite);
    }

    const textColor = corTextoTema();
    const gridColor = getComputedStyle(document.body).getPropertyValue("--border-color").trim() || "rgba(128, 128, 128, 0.15)";

    // Estado vazio: o gráfico se preenche conforme as consultas à carteira
    if (dados.length === 0) {
        const rect = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.max(1, Math.round(rect.width * dpr));
        canvas.height = Math.max(1, Math.round(rect.height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, rect.width, rect.height);
        ctx.font = "14px system-ui, sans-serif";
        ctx.fillStyle = corTextoSecundarioTema();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("Sem dados ainda — as consultas à carteira aparecerão aqui.", rect.width / 2, rect.height / 2);
        return;
    }

    // Com 1-2 pontos não existe segmento de linha: exibe os pontos visíveis
    const mostrarPontos = dados.length <= 2;

    const labels = dados.map(d => {
        const dt = new Date(d.recorded_at);
        return dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
    });

    // Plugin pré-atentivo: destaca o último ponto com etiquetas de valor imediato
    const ultimoPontoLabelPlugin = {
        id: "ultimoPontoLabel",
        afterDatasetsDraw(chart) {
            if (!dados || dados.length === 0) return;
            const lastIdx = dados.length - 1;
            const ctxChart = chart.ctx;
            const metaYield = chart.getDatasetMeta(0);
            const metaPatr = chart.getDatasetMeta(1);
            if (!metaYield?.data?.[lastIdx] || !metaPatr?.data?.[lastIdx]) return;

            const ptYield = metaYield.data[lastIdx];
            const ptPatr = metaPatr.data[lastIdx];
            const lastYieldVal = dados[lastIdx].yield;
            const lastPatrVal = dados[lastIdx].value;

            ctxChart.save();
            ctxChart.font = "bold 11px system-ui, sans-serif";

            // Label Patrimônio (Azul #0072b2)
            if (lastPatrVal !== null && lastPatrVal !== undefined) {
                const textPatr = formatarMoeda(lastPatrVal);
                const textWidth = ctxChart.measureText(textPatr).width;
                const boxX = Math.max(chart.chartArea.left + 4, ptPatr.x - textWidth - 14);
                const boxY = ptPatr.y - 10;
                ctxChart.fillStyle = "rgba(0, 114, 178, 0.92)";
                ctxChart.beginPath();
                if (ctxChart.roundRect) {
                    ctxChart.roundRect(boxX, boxY, textWidth + 10, 20, 4);
                } else {
                    ctxChart.rect(boxX, boxY, textWidth + 10, 20);
                }
                ctxChart.fill();
                ctxChart.fillStyle = "#ffffff";
                ctxChart.textBaseline = "middle";
                ctxChart.textAlign = "left";
                ctxChart.fillText(textPatr, boxX + 5, boxY + 10);
            }

            // Label Yield (Laranja #e69f00)
            if (lastYieldVal !== null && lastYieldVal !== undefined) {
                const textYield = `${lastYieldVal >= 0 ? "▲ +" : "▼ "}${formatNumber(lastYieldVal, 2)}%`;
                const textWidth = ctxChart.measureText(textYield).width;
                const boxX = Math.max(chart.chartArea.left + 4, ptYield.x - textWidth - 14);
                let boxY = ptYield.y - 10;
                if (Math.abs(ptPatr.y - ptYield.y) < 24) {
                    boxY = ptYield.y > ptPatr.y ? ptYield.y + 6 : ptYield.y - 24;
                }
                ctxChart.fillStyle = "rgba(230, 159, 0, 0.95)";
                ctxChart.beginPath();
                if (ctxChart.roundRect) {
                    ctxChart.roundRect(boxX, boxY, textWidth + 10, 20, 4);
                } else {
                    ctxChart.rect(boxX, boxY, textWidth + 10, 20);
                }
                ctxChart.fill();
                ctxChart.fillStyle = "#1e1e24";
                ctxChart.textBaseline = "middle";
                ctxChart.textAlign = "left";
                ctxChart.fillText(textYield, boxX + 5, boxY + 10);
            }

            ctxChart.restore();
        }
    };

    // Gráfico único: Yield (%) e Patrimônio sobrepostos no mesmo eixo X,
    // com eixos Y independentes e grades mapeadas nas cores das séries
    chartEvolucaoInstancia = new Chart(ctx, {
        type: "line",
        data: {
            labels,
            datasets: [
                {
                    label: "Yield (%)",
                    yAxisID: "yYield",
                    data: dados.map(d => (d.yield === null || d.yield === undefined ? null : d.yield)),
                    borderColor: "#e69f00",
                    backgroundColor: "rgba(230, 159, 0, 0.15)",
                    fill: true,
                    tension: 0.3,
                    borderWidth: 2,
                    pointRadius: dados.map((d, i) => (i === dados.length - 1 ? 6 : (mostrarPontos ? 4 : 0))),
                    pointHoverRadius: 8,
                    pointBackgroundColor: "#e69f00",
                    pointBorderColor: "#e69f00",
                    pointBorderWidth: 0
                },
                {
                    label: "Patrimônio",
                    yAxisID: "yPatrimonio",
                    data: dados.map(d => d.value),
                    borderColor: "#0072b2",
                    backgroundColor: "rgba(0, 114, 178, 0.25)",
                    fill: true,
                    tension: 0.3,
                    borderWidth: 2,
                    pointRadius: dados.map((d, i) => (i === dados.length - 1 ? 6 : (mostrarPontos ? 4 : 0))),
                    pointHoverRadius: 8,
                    pointBackgroundColor: "#0072b2",
                    pointBorderColor: "#0072b2",
                    pointBorderWidth: 0
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: "index",
                intersect: false
            },
            plugins: {
                legend: {
                    position: "top",
                    labels: { color: textColor, font: { family: "system-ui, sans-serif", size: 12 } }
                },
                tooltip: {
                    mode: "index",
                    intersect: false,
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || "";
                            if (label) label += ": ";
                            const valor = context.parsed.y;
                            if (valor === null) return label;
                            if (context.dataset.yAxisID === "yPatrimonio") {
                                return label + formatarMoeda(valor);
                            }
                            return label + `${valor >= 0 ? "+" : ""}${formatNumber(valor, 2)}%`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: gridColor },
                    ticks: { display: false }
                },
                yYield: {
                    type: "linear",
                    position: "left",
                    grid: {
                        color: "rgba(230, 159, 0, 0.14)", // alaranjado suave vinculado à série Yield
                        drawOnChartArea: true
                    },
                    ticks: { display: false }
                },
                yPatrimonio: {
                    type: "linear",
                    position: "right",
                    grid: {
                        color: "rgba(0, 114, 178, 0.14)", // azul suave vinculado à série Patrimônio
                        drawOnChartArea: true,
                        borderDash: [3, 3]
                    },
                    ticks: { display: false }
                }
            }
        },
        plugins: [ultimoPontoLabelPlugin]
    });
}

function configurarFiltrosEvolucao() {
    const container = document.getElementById("evolucao-filtros");
    if (!container) return;
    container.querySelectorAll(".period-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            container.querySelectorAll(".period-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            evolucaoPeriodo = btn.dataset.period;
            renderizarEvolucao();
        });
    });
}

// ===================================================================
// Yield por grupo e por ramo (barras horizontais)
// ===================================================================

let chartYieldGrupoInstancia = null;
let chartYieldRamoInstancia = null;

function configurarSwitchCarteira() {
    const container = document.getElementById("switch-carteira-grafico");
    if (!container) return;
    container.querySelectorAll(".period-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            carteiraViewMode = btn.dataset.view;
            container.querySelectorAll(".period-btn").forEach(b => {
                b.classList.toggle("active", b === btn);
            });
            aplicarVisaoCarteira();
        });
    });
}

function aplicarVisaoCarteira() {
    const modoYield = carteiraViewMode === "yield";
    const viewEvolucao = document.getElementById("carteira-view-evolucao");
    const viewYield = document.getElementById("carteira-view-yield");
    const filtros = document.getElementById("evolucao-filtros");
    const titulo = document.getElementById("titulo-carteira-grafico");

    if (viewEvolucao) viewEvolucao.classList.toggle("hidden", modoYield);
    if (viewYield) viewYield.classList.toggle("hidden", !modoYield);
    if (filtros) filtros.classList.toggle("hidden", modoYield);
    if (titulo) titulo.textContent = modoYield ? "Yield da Carteira" : "Evolução da Carteira";

    if (modoYield) {
        renderizarYieldCarteira();
    } else {
        renderizarEvolucao();
    }
}

// Agrega os ativos por grupo ou ramo, calculando yield e patrimônio.
function agregarYieldCarteira(assets, chave, rotuloVazio) {
    const mapa = new Map();

    assets.forEach(asset => {
        const nome = String(asset[chave] || "").trim() || rotuloVazio;
        const item = mapa.get(nome) || { nome, patrimonio: 0, custo: 0 };
        item.patrimonio += asset.total || 0;
        item.custo += asset.cost || 0;
        mapa.set(nome, item);
    });

    return Array.from(mapa.values())
        .map(item => ({
            nome: item.nome,
            patrimonio: item.patrimonio,
            yield: item.custo > 0 ? (item.patrimonio / item.custo - 1) * 100 : null
        }))
        .sort((a, b) => (b.yield ?? -Infinity) - (a.yield ?? -Infinity));
}

function desenharMensagemCanvas(canvas, mensagem) {
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillStyle = corTextoSecundarioTema();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(mensagem, rect.width / 2, rect.height / 2);
}

function renderizarYieldGrafico(canvasId, instancia, itens) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === "undefined") return instancia;

    if (instancia) {
        instancia.destroy();
        instancia = null;
    }

    if (!itens.length) {
        desenharMensagemCanvas(canvas, "Sem ativos com preço de compra para calcular o yield.");
        return null;
    }

    const textColor = corTextoTema();
    const gridColor = getComputedStyle(document.body).getPropertyValue("--border-color").trim() || "rgba(128, 128, 128, 0.15)";

    return new Chart(canvas, {
        type: "bar",
        data: {
            labels: itens.map(item => item.nome),
            datasets: [{
                label: "Yield",
                data: itens.map(item => (item.yield === null ? 0 : item.yield)),
                backgroundColor: itens.map(item => colorForGroup(item.nome)),
                borderRadius: 4,
                maxBarThickness: 26
            }]
        },
        options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const item = itens[context.dataIndex];
                            const yieldTxt = item.yield === null
                                ? "—"
                                : `${item.yield >= 0 ? "+" : ""}${formatNumber(item.yield, 2)}%`;
                            return [
                                `Yield: ${yieldTxt}`,
                                `Patrimônio: ${formatarMoeda(item.patrimonio)}`
                            ];
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: gridColor },
                    ticks: {
                        color: textColor,
                        callback: value => `${formatNumber(value, 0)}%`
                    }
                },
                y: {
                    grid: { display: false },
                    ticks: { color: textColor }
                }
            }
        }
    });
}

function renderizarYieldCarteira() {
    const assets = investmentPortfolio?.assets || [];
    const porGrupo = agregarYieldCarteira(assets, "group", "Sem grupo");
    const porRamo = agregarYieldCarteira(assets, "sector", "Sem ramo");

    chartYieldGrupoInstancia = renderizarYieldGrafico(
        "chart-yield-grupo",
        chartYieldGrupoInstancia,
        porGrupo
    );
    chartYieldRamoInstancia = renderizarYieldGrafico(
        "chart-yield-ramo",
        chartYieldRamoInstancia,
        porRamo
    );
}

// ===================================================================
// Gerenciamento de Carteira de Investimento (CRUD)
// ===================================================================

let carteiraGerenciarAtivos = [];

function initCarteiraGerenciar() {
    const btnAdicionar = document.getElementById("btn-carteira-gerenciar-adicionar");
    if (btnAdicionar) {
        btnAdicionar.addEventListener("click", adicionarLinhaCarteira);
    }

    const btnSalvar = document.getElementById("btn-carteira-gerenciar-salvar");
    if (btnSalvar) {
        btnSalvar.addEventListener("click", salvarCarteiraGerenciar);
    }

    // Upload CSV
    const uploadTrigger = document.getElementById("btn-carteira-gerenciar-upload-trigger");
    const uploadInput = document.getElementById("btn-carteira-gerenciar-upload");
    if (uploadTrigger && uploadInput) {
        uploadTrigger.addEventListener("click", () => uploadInput.click());
        uploadInput.addEventListener("change", (e) => {
            if (e.target.files && e.target.files[0]) {
                importarCarteiraCSV(e.target.files[0]);
            }
        });
    }

    // Download CSV
    const btnDownload = document.getElementById("btn-carteira-gerenciar-download");
    if (btnDownload) {
        btnDownload.addEventListener("click", downloadCarteiraCSV);
    }
}

async function carregarCarteiraGerenciar() {
    exibirLoading(true);
    try {
        const resp = await fetch("/api/investments");
        if (resp.status === 401) {
            realizarLogout();
            return;
        }
        if (!resp.ok) throw new Error("Falha ao carregar ativos");

        carteiraGerenciarAtivos = await resp.json();

        // Ordena por ticker
        carteiraGerenciarAtivos.sort((a, b) => (a.ticker || "").localeCompare(b.ticker || ""));

        renderizarCarteiraGerenciar();

        // Carrega também a tabela de rendimento
        carregarYieldDetails();
    } catch (e) {
        console.error(e);
        alert("Não foi possível carregar a carteira.");
    } finally {
        exibirLoading(false);
    }
}

async function carregarYieldDetails() {
    try {
        const resp = await fetch("/api/investments/yield-details");
        if (!resp.ok) return;

        const details = await resp.json();
        renderizarYieldDetails(details);
    } catch (e) {
        console.error(e);
    }
}

function renderizarYieldDetails(details) {
    const tbody = document.getElementById("carteira-yield-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!details || details.length === 0) {
        const tr = document.createElement("tr");
        tr.innerHTML = '<td colspan="5" style="text-align:center;color:var(--text-secondary);">Nenhum ativo cadastrado.</td>';
        tbody.appendChild(tr);
        return;
    }

    details.forEach(item => {
        const tr = document.createElement("tr");
        appendCell(tr, item.ticker, "", true);
        appendCell(tr, item.quantity, "numeric");
        appendCell(tr, formatarMoeda(item.avg_purchase_price || 0), "numeric");
        appendCell(tr, formatarMoeda(item.current_price || 0), "numeric");

        const tdYield = document.createElement("td");
        tdYield.className = "numeric";
        if (item.yield_percent !== null && item.yield_percent !== undefined) {
            const signal = item.yield_percent >= 0 ? "+" : "";
            const seta = item.yield_percent >= 0 ? "▲ " : "▼ ";
            tdYield.textContent = `${seta}${signal}${formatNumber(item.yield_percent, 2)}%`;
            tdYield.style.color = item.yield_percent >= 0 ? "var(--color-receita, #009e73)" : "var(--color-despesa, #d55e00)";
            tdYield.style.fontWeight = "600";
        } else {
            tdYield.textContent = "-";
        }
        tr.appendChild(tdYield);

        tbody.appendChild(tr);
    });
}

function renderizarCarteiraGerenciar() {
    const tbody = document.getElementById("carteira-gerenciar-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    const disclaimer = document.getElementById("carteira-gerenciar-disclaimer");

    if (carteiraGerenciarAtivos.length === 0) {
        const tr = document.createElement("tr");
        tr.innerHTML = '<td colspan="7" style="text-align:center;color:var(--text-secondary);">Nenhum ativo cadastrado. Clique em "Adicionar Ativo" para começar.</td>';
        tbody.appendChild(tr);
        if (disclaimer) disclaimer.classList.remove("hidden");
        return;
    }

    if (disclaimer) disclaimer.classList.add("hidden");

    carteiraGerenciarAtivos.forEach((asset, idx) => {
        const tr = document.createElement("tr");
        tr.dataset.assetIndex = idx;

        // Botão deletar
        const tdDel = document.createElement("td");
        tdDel.style.textAlign = "left";
        tdDel.style.width = "40px";
        tdDel.style.paddingLeft = "6px";
        tdDel.innerHTML = `<button class="btn-delete-row" onclick="removerAtivoCarteira(${idx})" title="Remover Ativo"><i class="fa-solid fa-trash-can"></i></button>`;
        tr.appendChild(tdDel);

        // Empresa
        const tdEmpresa = document.createElement("td");
        const inputEmpresa = document.createElement("input");
        inputEmpresa.type = "text";
        inputEmpresa.className = "cell-input";
        inputEmpresa.value = asset.company || "";
        inputEmpresa.addEventListener("change", (e) => {
            carteiraGerenciarAtivos[idx].company = e.target.value.trim();
        });
        tdEmpresa.appendChild(inputEmpresa);
        tr.appendChild(tdEmpresa);

        // Ativo (Ticker)
        const tdTicker = document.createElement("td");
        const inputTicker = document.createElement("input");
        inputTicker.type = "text";
        inputTicker.className = "cell-input";
        inputTicker.value = asset.ticker || "";
        inputTicker.addEventListener("change", (e) => {
            carteiraGerenciarAtivos[idx].ticker = e.target.value.trim().toUpperCase();
        });
        tdTicker.appendChild(inputTicker);
        tr.appendChild(tdTicker);

        // Quantidade
        const tdQtd = document.createElement("td");
        const inputQtd = document.createElement("input");
        inputQtd.type = "number";
        inputQtd.min = "0";
        inputQtd.step = "1";
        inputQtd.className = "cell-input cell-input-number";
        inputQtd.value = asset.quantity || 0;
        inputQtd.addEventListener("change", (e) => {
            carteiraGerenciarAtivos[idx].quantity = parseInt(e.target.value) || 0;
        });
        tdQtd.appendChild(inputQtd);
        tr.appendChild(tdQtd);

        // Meta
        const tdMeta = document.createElement("td");
        const inputMeta = document.createElement("input");
        inputMeta.type = "number";
        inputMeta.min = "0";
        inputMeta.step = "0.01";
        inputMeta.className = "cell-input cell-input-number";
        inputMeta.value = asset.target ?? "";
        inputMeta.placeholder = "0.00";
        inputMeta.addEventListener("change", (e) => {
            const val = e.target.value.trim();
            carteiraGerenciarAtivos[idx].target = val === "" ? null : parseFloat(val);
        });
        tdMeta.appendChild(inputMeta);
        tr.appendChild(tdMeta);

        // Ramo (Sector)
        const tdSector = document.createElement("td");
        const inputSector = document.createElement("input");
        inputSector.type = "text";
        inputSector.className = "cell-input";
        inputSector.value = asset.sector || "";
        inputSector.addEventListener("change", (e) => {
            carteiraGerenciarAtivos[idx].sector = e.target.value.trim();
        });
        tdSector.appendChild(inputSector);
        tr.appendChild(tdSector);

        // Grupo
        const tdGroup = document.createElement("td");
        const inputGroup = document.createElement("input");
        inputGroup.type = "text";
        inputGroup.className = "cell-input";
        inputGroup.value = asset.group || "";
        inputGroup.addEventListener("change", (e) => {
            carteiraGerenciarAtivos[idx].group = e.target.value.trim();
        });
        tdGroup.appendChild(inputGroup);
        tr.appendChild(tdGroup);

        tbody.appendChild(tr);
    });
}

function adicionarLinhaCarteira() {
    carteiraGerenciarAtivos.push({
        id: null,
        company: "",
        ticker: "",
        quantity: 0,
        purchase_price: null,
        target: null,
        sector: "",
        group: "",
    });
    renderizarCarteiraGerenciar();

    // Rola para o final
    setTimeout(() => {
        const container = document.querySelector("#tab-carteira-gerenciar .table-container");
        if (container) container.scrollTop = container.scrollHeight;
    }, 100);
}

function removerAtivoCarteira(idx) {
    if (!confirm("Remover este ativo da carteira?")) return;
    carteiraGerenciarAtivos.splice(idx, 1);
    renderizarCarteiraGerenciar();
}

async function salvarCarteiraGerenciar() {
    // Valida: ticker obrigatório
    for (const asset of carteiraGerenciarAtivos) {
        if (!asset.ticker || !asset.ticker.trim()) {
            alert("Todos os ativos precisam ter um ticker (Ativo) preenchido.");
            return;
        }
    }

    exibirLoading(true);
    try {
        // Gera CSV em memória
        const header = "Empresa,Ativo,Quantidade,PrecoCompra,Meta,Ramo,Grupo\n";
        const rows = carteiraGerenciarAtivos.map(a =>
            `"${a.company || ""}","${(a.ticker || "").toUpperCase()}",${a.quantity || 0},${a.purchase_price ?? ""},${a.target ?? ""},"${a.sector || ""}","${a.group || ""}"`
        ).join("\n");
        const csvBlob = new Blob([header + rows], { type: "text/csv" });
        const fd = new FormData();
        fd.append("file", csvBlob, "carteira.csv");

        const resp = await fetch("/api/investments/upload", {
            method: "POST",
            body: fd
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || "Erro ao salvar carteira");

        alert("Carteira salva com sucesso!");
        await carregarCarteiraGerenciar();
        // Recarrega também a view da carteira
        if (investmentPortfolio) { await carregarInvestments(); carregarEvolucao(); }
    } catch (e) {
        console.error(e);
        alert(e.message || "Não foi possível salvar a carteira.");
    } finally {
        exibirLoading(false);
    }
}

async function importarCarteiraCSV(file) {
    if (!confirm("A importação substituirá TODOS os ativos atuais pelos dados do CSV. Deseja continuar?")) {
        document.getElementById("btn-carteira-gerenciar-upload").value = "";
        return;
    }

    const fd = new FormData();
    fd.append("file", file);

    exibirLoading(true);
    try {
        const resp = await fetch("/api/investments/upload", {
            method: "POST",
            body: fd
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || "Falha na importação");
        alert(data.message || "Carteira importada com sucesso!");
        await carregarCarteiraGerenciar();
        if (investmentPortfolio) { await carregarInvestments(); carregarEvolucao(); }
    } catch (e) {
        console.error(e);
        alert(e.message || "Não foi possível importar a carteira.");
    } finally {
        document.getElementById("btn-carteira-gerenciar-upload").value = "";
        exibirLoading(false);
    }
}

async function downloadCarteiraCSV() {
    exibirLoading(true);
    try {
        const response = await fetch("/api/investments/download");
        if (!response.ok) throw new Error("Falha na exportação.");
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "carteira.csv";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    } catch (e) {
        console.error(e);
        alert("Não foi possível exportar a carteira.");
    } finally {
        exibirLoading(false);
    }
}

// ===================================================================
// Settings / Configurações (Tipos e Categorias)
// ===================================================================

// Variáveis de estado das configurações
let settingsTipos = [];
let settingsCategorias = [];
let chartCategoriaComparativo = null;

function initSettings() {
    const btnAddTipo = document.getElementById("btn-settings-add-tipo");
    const btnAddCategoria = document.getElementById("btn-settings-add-categoria");
    if (btnAddTipo) btnAddTipo.addEventListener("click", handleAddTipo);
    if (btnAddCategoria) btnAddCategoria.addEventListener("click", handleAddCategoria);
}

async function carregarSettings() {
    try {
        // Carrega tipos e categorias em paralelo
        const [tiposResp, categoriasResp] = await Promise.all([
            fetch("/api/settings/tipos"),
            fetch("/api/settings/categorias")
        ]);

        if (tiposResp.ok) settingsTipos = await tiposResp.json();
        if (categoriasResp.ok) settingsCategorias = await categoriasResp.json();

        // Atualiza cache dos dropdowns da tabela
        dropdownTiposCache = settingsTipos.map(t => ({ id: t.id, nome: t.nome }));
        dropdownCategoriasCache = settingsCategorias.map(c => ({
            id: c.id,
            nome: c.nome,
            tipo_id: c.tipo_id,
            tipo_nome: c.tipo_nome,
        }));

        renderizarSettingsTipos();
        renderizarSettingsCategorias();
        popularSelectTipoCategoria();
        atualizarFiltroTipoOpcoes();
        atualizarFiltroCategoriaOpcoes();
        atualizarVisibilidadeGerenciaTipos();

        // Atualiza o gráfico de categoria comparativo com as metas carregadas
        atualizarGraficoCategoriaComparativo();
    } catch (e) {
        console.error("Erro ao carregar configurações:", e);
    }
}

// ISSUE 2: gerência de tipos (criar/editar/excluir) é restrita a
// administradores; a UI oculta os controles para os demais usuários.
function atualizarVisibilidadeGerenciaTipos() {
    const podeGerenciar = !!(window.USUARIO_ATUAL && window.USUARIO_ATUAL.is_admin);
    const form = document.getElementById("settings-tipo-form");
    if (form) form.classList.toggle("hidden", !podeGerenciar);
}

function renderizarSettingsTipos() {
    const tbody = document.getElementById("settings-tipos-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    const podeGerenciar = !!(window.USUARIO_ATUAL && window.USUARIO_ATUAL.is_admin);

    if (settingsTipos.length === 0) {
        const tr = document.createElement("tr");
        tr.innerHTML = '<td colspan="5" style="text-align:center;color:var(--text-secondary);">Nenhum tipo cadastrado.</td>';
        tbody.appendChild(tr);
        return;
    }

    settingsTipos.forEach(tipo => {
        const tr = document.createElement("tr");
        tr.dataset.tipoId = tipo.id;

        const tdId = document.createElement("td");
        tdId.textContent = tipo.id;
        tr.appendChild(tdId);

        const tdNome = document.createElement("td");
        tdNome.className = "td-nome";
        if (tipo.is_protegido || !podeGerenciar) {
            tdNome.innerHTML = `<span class="view-text">${escHtml(tipo.nome)}</span>`;
        } else {
            // Modo visualização: texto + botão editar (lápis)
            tdNome.innerHTML = `
                <div class="settings-view-mode" data-mode="view">
                    <span class="view-text">${escHtml(tipo.nome)}</span>
                    <button class="btn-edit settings-tipo-edit-trigger" title="Editar"><i class="fa-solid fa-pencil"></i></button>
                </div>
                <div class="settings-edit-mode hidden" data-mode="edit">
                    <input type="text" class="edit-input settings-tipo-edit-nome" value="${escHtml(tipo.nome)}">
                    <button class="btn btn-primary btn-xs settings-tipo-save" title="Salvar"><i class="fa-solid fa-check"></i></button>
                    <button class="btn btn-secondary btn-xs settings-tipo-cancel" title="Cancelar"><i class="fa-solid fa-xmark"></i></button>
                </div>
            `;
            // Botão Editar
            const editTrigger = tdNome.querySelector(".settings-tipo-edit-trigger");
            editTrigger.addEventListener("click", () => {
                tdNome.querySelector('[data-mode="view"]').classList.add("hidden");
                tdNome.querySelector('[data-mode="edit"]').classList.remove("hidden");
                tdNome.querySelector(".settings-tipo-edit-nome").focus();
            });
            // Botão Salvar
            const saveBtn = tdNome.querySelector(".settings-tipo-save");
            saveBtn.addEventListener("click", async () => {
                const input = tdNome.querySelector(".settings-tipo-edit-nome");
                const novoNome = input.value.trim();
                if (!novoNome) return alert("Nome não pode estar vazio.");
                await atualizarTipo(tipo.id, novoNome);
            });
            // Botão Cancelar
            const cancelBtn = tdNome.querySelector(".settings-tipo-cancel");
            cancelBtn.addEventListener("click", () => {
                tdNome.querySelector('[data-mode="view"]').classList.remove("hidden");
                tdNome.querySelector('[data-mode="edit"]').classList.add("hidden");
                tdNome.querySelector(".settings-tipo-edit-nome").value = tipo.nome;
            });
        }
        tr.appendChild(tdNome);

        const tdProt = document.createElement("td");
        tdProt.innerHTML = tipo.is_protegido
            ? '<span style="color:var(--color-receita);"><i class="fa-solid fa-lock"></i> Sim</span>'
            : '<span style="color:var(--text-muted);"><i class="fa-solid fa-unlock"></i> Não</span>';
        tr.appendChild(tdProt);

        const tdAcoes = document.createElement("td");
        if (!tipo.is_protegido && podeGerenciar) {
            tdAcoes.innerHTML = `<button class="btn btn-danger-outline btn-xs settings-tipo-del" data-id="${tipo.id}" data-nome="${escHtml(tipo.nome)}"><i class="fa-solid fa-trash-can"></i></button>`;
            const delBtn = tdAcoes.querySelector(".settings-tipo-del");
            if (delBtn) {
                delBtn.addEventListener("click", async () => {
                    if (!confirm(`Remover tipo "${tipo.nome}"?`)) return;
                    await removerTipo(tipo.id);
                });
            }
        } else {
            tdAcoes.innerHTML = '<span style="color:var(--text-muted);">—</span>';
        }
        tr.appendChild(tdAcoes);

        tbody.appendChild(tr);
    });
}

function renderizarSettingsCategorias() {
    const tbody = document.getElementById("settings-categorias-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (settingsCategorias.length === 0) {
        const tr = document.createElement("tr");
        tr.innerHTML = '<td colspan="6" style="text-align:center;color:var(--text-secondary);">Nenhuma categoria cadastrada.</td>';
        tbody.appendChild(tr);
        return;
    }

    settingsCategorias.forEach(cat => {
        const tr = document.createElement("tr");
        tr.dataset.catId = cat.id;

        const tdId = document.createElement("td");
        tdId.textContent = cat.id;
        tr.appendChild(tdId);

        const tdTipo = document.createElement("td");
        tdTipo.className = "td-tipo";
        if (cat.is_protegido) {
            tdTipo.innerHTML = `<span class="view-text">${escHtml(cat.tipo_nome || "—")}</span>`;
        } else {
            tdTipo.innerHTML = `
                <div class="settings-view-mode" data-mode="view">
                    <span class="view-text">${escHtml(cat.tipo_nome || "—")}</span>
                    <button class="btn-edit settings-cat-edit-trigger" title="Editar"><i class="fa-solid fa-pencil"></i></button>
                </div>
                <div class="settings-edit-mode hidden" data-mode="edit">
                    <select class="edit-select settings-cat-edit-tipo"></select>
                    <input type="text" class="edit-input settings-cat-edit-nome" value="${escHtml(cat.nome)}">
                    <input type="number" class="edit-input settings-cat-edit-valor" value="${cat.valor}" step="0.01" style="max-width:120px;">
                    <button class="btn btn-primary btn-xs settings-cat-save" title="Salvar"><i class="fa-solid fa-check"></i></button>
                    <button class="btn btn-secondary btn-xs settings-cat-cancel" title="Cancelar"><i class="fa-solid fa-xmark"></i></button>
                </div>
            `;
            // Preenche select de tipos
            const selectTipo = tdTipo.querySelector(".settings-cat-edit-tipo");
            settingsTipos.forEach(tp => {
                const opt = document.createElement("option");
                opt.value = tp.id;
                opt.textContent = tp.nome;
                if (tp.id === cat.tipo_id) opt.selected = true;
                selectTipo.appendChild(opt);
            });
            // Botão Editar
            const editTrigger = tdTipo.querySelector(".settings-cat-edit-trigger");
            editTrigger.addEventListener("click", () => {
                tdTipo.querySelector('[data-mode="view"]').classList.add("hidden");
                tdTipo.querySelector('[data-mode="edit"]').classList.remove("hidden");
                tdTipo.querySelector(".settings-cat-edit-nome").focus();
            });
            // Botão Salvar
            const saveBtn = tdTipo.querySelector(".settings-cat-save");
            saveBtn.addEventListener("click", async () => {
                const nomeInput = tdTipo.querySelector(".settings-cat-edit-nome");
                const valorInput = tdTipo.querySelector(".settings-cat-edit-valor");
                const tipoSelect = tdTipo.querySelector(".settings-cat-edit-tipo");
                const novoNome = nomeInput.value.trim();
                const novoValor = parseFloat(valorInput.value) || 0.0;
                const novoTipoId = parseInt(tipoSelect.value);
                if (!novoNome) return alert("Nome não pode estar vazio.");
                if (!novoTipoId) return alert("Selecione um tipo.");
                await atualizarCategoria(cat.id, novoNome, novoValor, novoTipoId);
            });
            // Botão Cancelar
            const cancelBtn = tdTipo.querySelector(".settings-cat-cancel");
            cancelBtn.addEventListener("click", () => {
                tdTipo.querySelector('[data-mode="view"]').classList.remove("hidden");
                tdTipo.querySelector('[data-mode="edit"]').classList.add("hidden");
            });
        }
        tr.appendChild(tdTipo);

        // Coluna Nome (apenas visualização, pois edição está junto do tipo)
        const tdNome = document.createElement("td");
        tdNome.className = "td-nome";
        tdNome.textContent = cat.nome;
        tr.appendChild(tdNome);

        const tdValor = document.createElement("td");
        tdValor.className = "td-valor";
        tdValor.textContent = formatarMoeda(cat.valor);
        tr.appendChild(tdValor);

        const tdProt = document.createElement("td");
        tdProt.innerHTML = cat.is_protegido
            ? '<span style="color:var(--color-receita);"><i class="fa-solid fa-lock"></i> Sim</span>'
            : '<span style="color:var(--text-muted);"><i class="fa-solid fa-unlock"></i> Não</span>';
        tr.appendChild(tdProt);

        const tdAcoes = document.createElement("td");
        if (!cat.is_protegido) {
            tdAcoes.innerHTML = `<button class="btn btn-danger-outline btn-xs settings-cat-del" data-id="${cat.id}"><i class="fa-solid fa-trash-can"></i></button>`;
            const delBtn = tdAcoes.querySelector(".settings-cat-del");
            if (delBtn) {
                delBtn.addEventListener("click", async () => {
                    if (!confirm(`Remover categoria "${cat.nome}"?`)) return;
                    await removerCategoria(cat.id);
                });
            }
        } else {
            tdAcoes.innerHTML = '<span style="color:var(--text-muted);">—</span>';
        }
        tr.appendChild(tdAcoes);

        tbody.appendChild(tr);
    });
}

// Utilitário para escapar HTML
function escHtml(str) {
    if (!str) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function popularSelectTipoCategoria() {
    const select = document.getElementById("settings-cat-tipo");
    if (!select) return;
    const currentVal = select.value;
    select.innerHTML = '<option value="">Selecione...</option>';
    settingsTipos.forEach(tipo => {
        const opt = document.createElement("option");
        opt.value = tipo.id;
        opt.textContent = tipo.nome;
        if (tipo.id == currentVal) opt.selected = true;
        select.appendChild(opt);
    });
}

async function handleAddTipo() {
    const input = document.getElementById("settings-tipo-nome");
    const nome = input.value.trim();
    if (!nome) return alert("Informe o nome do tipo.");

    try {
        const resp = await fetch("/api/settings/tipos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nome })
        });
        const data = await resp.json();
        if (!resp.ok) {
            alert(data.detail || "Erro ao criar tipo.");
            return;
        }
        input.value = "";
        await carregarSettings();
        popularSeletorTipoDetalhe();
    } catch (e) {
        console.error(e);
        alert("Erro de conexão.");
    }
}

async function atualizarTipo(id, nome) {
    try {
        const resp = await fetch(`/api/settings/tipos/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nome })
        });
        const data = await resp.json();
        if (!resp.ok) {
            alert(data.detail || "Erro ao atualizar tipo.");
            return;
        }
        await carregarSettings();
        popularSeletorTipoDetalhe();
    } catch (e) {
        console.error(e);
        alert("Erro de conexão.");
    }
}

async function removerTipo(id) {
    try {
        const resp = await fetch(`/api/settings/tipos/${id}`, {
            method: "DELETE"
        });
        const data = await resp.json();
        if (!resp.ok) {
            alert(data.detail || "Erro ao remover tipo.");
            return;
        }
        await carregarSettings();
        popularSeletorTipoDetalhe();
    } catch (e) {
        console.error(e);
        alert("Erro de conexão.");
    }
}

async function handleAddCategoria() {
    const nomeInput = document.getElementById("settings-cat-nome");
    const valorInput = document.getElementById("settings-cat-valor");
    const tipoSelect = document.getElementById("settings-cat-tipo");
    const nome = nomeInput.value.trim();
    const valor = parseFloat(valorInput.value) || 0.0;
    const tipo_id = parseInt(tipoSelect.value);

    if (!nome) return alert("Informe o nome da categoria.");
    if (!tipo_id) return alert("Selecione um tipo.");

    try {
        const resp = await fetch("/api/settings/categorias", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nome, valor, tipo_id })
        });
        const data = await resp.json();
        if (!resp.ok) {
            alert(data.detail || "Erro ao criar categoria.");
            return;
        }
        nomeInput.value = "";
        valorInput.value = "0.00";
        await carregarSettings();
    } catch (e) {
        console.error(e);
        alert("Erro de conexão.");
    }
}

async function atualizarCategoria(id, nome, valor, tipo_id) {
    try {
        const resp = await fetch(`/api/settings/categorias/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nome, valor, tipo_id })
        });
        const data = await resp.json();
        if (!resp.ok) {
            alert(data.detail || "Erro ao atualizar categoria.");
            return;
        }
        await carregarSettings();
    } catch (e) {
        console.error(e);
        alert("Erro de conexão.");
    }
}

async function removerCategoria(id) {
    try {
        const resp = await fetch(`/api/settings/categorias/${id}`, {
            method: "DELETE"
        });
        const data = await resp.json();
        if (!resp.ok) {
            alert(data.detail || "Erro ao remover categoria.");
            return;
        }
        await carregarSettings();
    } catch (e) {
        console.error(e);
        alert("Erro de conexão.");
    }
}

// ===================================================================
// Gráfico: Comportamento de Categorias (Não Receita vs Remuneração)
// ===================================================================

// Calcula os dados do gráfico de categoria comparativo a partir dos dados locais
function calcularDadosCategoriaComparativo() {
    const categoriasMap = {};
    let remuneracaoTotal = 0;
    const numMesFiltrado = MAPA_REVERSO_MES[mesFiltrado] || null;

    // Percorre dadosPivotados para somar por categoria
    dadosPivotados.forEach(row => {
        const tipo = getTipoFromRow(row).toLowerCase();
        const categoria = row.categoria.trim();
        if (!categoria) return;

        for (let m = 1; m <= 12; m++) {
            // Filtro por mês
            if (numMesFiltrado !== null && m !== numMesFiltrado) continue;

            const dadosMes = row.meses[m] || { valor: null, pago: false };
            const valor = parseFloat(dadosMes.valor) || 0;
            const pago = boolValue(dadosMes.pago);

            // Filtro "apenas efetivados"
            if (apenasPagosDetalhe && !pago) continue;

            if (tipo === "receita" && categoria.toLowerCase() === "remuneração") {
                remuneracaoTotal += valor;
            } else if (tipo !== "receita") {
                if (!categoriasMap[categoria]) {
                    categoriasMap[categoria] = { valor: 0, tipoNome: tipo };
                }
                categoriasMap[categoria].valor += valor;
                categoriasMap[categoria].tipoNome = tipo;
            }
        }
    });

    // Mapa de metas das categorias cadastradas
    const mapaMetas = {};
    settingsCategorias.forEach(cat => {
        mapaMetas[cat.nome.toLowerCase()] = cat.valor;
    });

    const categories = Object.entries(categoriasMap)
        .sort((a, b) => b[1].valor - a[1].valor)
        .map(([catName, catData]) => {
            const meta = mapaMetas[catName.toLowerCase()] || 0;
            const valorPercentual = remuneracaoTotal > 0 ? (catData.valor / remuneracaoTotal) * 100 : 0;
            const desvio = meta > 0 ? (valorPercentual - meta) : 0;
            return {
                categoria: catName,
                valor: catData.valor,
                valor_percentual_remuneracao: valorPercentual,
                meta: meta,
                desvio: desvio,
                tipoNome: catData.tipoNome,
            };
        });

    // Classifica: despesa primeiro, depois outros tipos
    const categoriasDespesa = categories.filter(c => c.tipoNome && c.tipoNome.toLowerCase() === "despesa");
    const categoriasOutros = categories.filter(c => !c.tipoNome || c.tipoNome.toLowerCase() !== "despesa");
    const sortByDesvioDesc = (a, b) => (b.desvio || 0) - (a.desvio || 0);
    categoriasDespesa.sort(sortByDesvioDesc);
    categoriasOutros.sort(sortByDesvioDesc);

    return {
        categories: [...categoriasDespesa, ...categoriasOutros],
        remuneracao_total: remuneracaoTotal,
        meta_total: settingsCategorias.reduce((sum, c) => sum + c.valor, 0),
    };
}

function atualizarGraficoCategoriaComparativo() {
    const canvas = document.getElementById("chart-categoria-comparativo");
    if (!canvas) return;

    const data = calcularDadosCategoriaComparativo();
    renderGraficoCategoriaComparativo(canvas, data);
}

function renderGraficoCategoriaComparativo(canvas, data) {
    const ctx = canvas.getContext("2d");
    const categories = data.categories || [];
    const remuneracaoTotal = data.remuneracao_total || 0;
    const metaTotal = data.meta_total || 0;

    if (chartCategoriaComparativo) {
        chartCategoriaComparativo.destroy();
    }

    if (categories.length === 0) {
        chartCategoriaComparativo = new Chart(ctx, {
            type: "bar",
            data: {
                labels: ["Sem dados"],
                datasets: [{
                    label: "Desvio (pp)",
                    data: [0],
                    backgroundColor: "rgba(128, 128, 128, 0.3)"
                }]
            },
            options: {
                indexAxis: "y",
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { enabled: false }
                },
                scales: {
                    x: {
                        grid: { color: "rgba(128, 128, 128, 0.15)" },
                        ticks: {
                            color: corTextoSecundarioTema(),
                            font: { family: "system-ui, sans-serif" },
                            callback: function(value) {
                                return value.toFixed(1) + "pp";
                            }
                        }
                    },
                    y: {
                        grid: { display: false },
                        ticks: {
                            color: corTextoSecundarioTema(),
                            font: { family: "system-ui, sans-serif" }
                        }
                    }
                }
            }
        });
        return;
    }

    const labels = categories.map(c => c.categoria);
    const desvios = categories.map(c => c.desvio || 0);

    // Cores: despesa = verde-azulado se economia / vermelhão se estouro; outros = cinza neutro
    const cores = categories.map(c => {
        const d = c.desvio || 0;
        const isDespesa = c.tipoNome && c.tipoNome.toLowerCase() === "despesa";
        if (isDespesa) {
            return d < 0 ? "rgba(0, 158, 115, 0.7)" : "rgba(213, 94, 0, 0.7)";
        } else {
            return "rgba(149, 165, 166, 0.7)";
        }
    });
    const bordas = categories.map(c => {
        const d = c.desvio || 0;
        const isDespesa = c.tipoNome && c.tipoNome.toLowerCase() === "despesa";
        if (isDespesa) {
            return d < 0 ? "rgba(0, 158, 115, 1)" : "rgba(213, 94, 0, 1)";
        } else {
            return "rgba(149, 165, 166, 1)";
        }
    });
    // Guarda dados das categorias para usar no tooltip
    const categoriasMap = {};
    categories.forEach(c => { categoriasMap[c.categoria] = c; });

    chartCategoriaComparativo = new Chart(ctx, {
        type: "bar",
        data: {
            labels: labels,
            datasets: [{
                label: "Desvio da Meta",
                data: desvios,
                backgroundColor: cores,
                borderColor: bordas,
                borderWidth: 1,
                borderRadius: 3
            }]
        },
        options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const catLabel = context.label;
                            const cat = categoriasMap[catLabel];
                            if (!cat) return "";
                            const desvio = cat.desvio || 0;
                            const meta = cat.meta || 0;
                            const valorCategoria = cat.valor || 0;
                            const valorPercentual = cat.valor_percentual_remuneracao || 0;
                            const lines = [];
                            lines.push(` Desvio: ${desvio >= 0 ? '+' : ''}${desvio.toFixed(1)}pp`);
                            lines.push(` Total: ${formatarMoeda(valorCategoria)} (${valorPercentual.toFixed(1)}%)`);
                            lines.push(` Meta: ${meta.toFixed(1)}%`);
                            return lines;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: "rgba(128, 128, 128, 0.15)" },
                    ticks: {
                        color: corTextoSecundarioTema(),
                        font: { family: "system-ui, sans-serif" },
                        callback: function(value) {
                            return (value >= 0 ? "+" : "") + value.toFixed(1) + "pp";
                        }
                    }
                },
                y: {
                    grid: { display: false },
                    ticks: {
                        color: corTextoTema(),
                        font: { family: "system-ui, sans-serif", size: 12 }
                    }
                }
            }
        }
    });
}

// Hook para carregar o gráfico comparativo junto com os outros dados
const originalAtualizarGraficos = atualizarGraficos;
atualizarGraficos = function() {
    originalAtualizarGraficos();
    atualizarGraficoCategoriaComparativo();
};

// --- Inicialização unificada ---
// ===================================================================
// Insights Financeiros e de Investimentos
// ===================================================================

async function carregarInsightFinanceiro() {
    try {
        const resp = await fetch(`/api/insights/financial?ano=${anoAtivo}`);
        if (resp.ok) {
            const data = await resp.json();
            exibirInsight('financial', data);
        }
    } catch (e) {
        console.error("Erro ao carregar insight financeiro:", e);
    }
}

async function carregarInsightInvestimento() {
    try {
        const resp = await fetch("/api/insights/investment");
        if (resp.ok) {
            const data = await resp.json();
            exibirInsight('investment', data);
        }
    } catch (e) {
        console.error("Erro ao carregar insight de investimento:", e);
    }
}

async function gerarInsightFinanceiro() {
    const btn = document.getElementById("btn-generate-financial-insight");
    const questionEl = document.getElementById("financial-insight-question");
    const question = questionEl ? questionEl.value.trim() : "";
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Gerando...';

    try {
        const resp = await fetch(`/api/insights/financial/generate?ano=${anoAtivo}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ question })
        });
        if (resp.status === 401) { realizarLogout(); return; }
        if (!resp.ok) {
            const err = await resp.json();
            alert(err.detail || "Erro ao gerar insight.");
            return;
        }
        const data = await resp.json();
        exibirInsight('financial', data);
        if (questionEl) questionEl.value = "";
        alert("Insight financeiro gerado com sucesso!");
    } catch (e) {
        console.error(e);
        alert("Erro de conexão ao gerar insight.");
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Gerar Insights Financeiros';
    }
}

async function gerarInsightInvestimento() {
    const btn = document.getElementById("btn-generate-investment-insight");
    const questionEl = document.getElementById("investment-insight-question");
    const question = questionEl ? questionEl.value.trim() : "";
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Gerando...';

    try {
        const resp = await fetch("/api/insights/investment/generate", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ question })
        });
        if (resp.status === 401) { realizarLogout(); return; }
        if (!resp.ok) {
            const err = await resp.json();
            alert(err.detail || "Erro ao gerar insight.");
            return;
        }
        const data = await resp.json();
        exibirInsight('investment', data);
        if (questionEl) questionEl.value = "";
        alert("Insight de investimento gerado com sucesso!");
    } catch (e) {
        console.error(e);
        alert("Erro de conexão ao gerar insight.");
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Gerar Insights de Investimentos';
    }
}

function exibirInsight(tipo, data) {
    const contentId = tipo === 'financial' ? 'financial-insight-content' : 'investment-insight-content';
    const dateId = tipo === 'financial' ? 'financial-insight-date' : 'investment-insight-date';

    const contentEl = document.getElementById(contentId);
    const dateEl = document.getElementById(dateId);
    if (!contentEl) return;

    // Texto plano: só converte quebras de linha
    const texto = data.content
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');

    contentEl.innerHTML = texto;

    if (dateEl && data.created_at) {
        try {
            const d = new Date(data.created_at);
            dateEl.textContent = `Última atualização: ${d.toLocaleString('pt-BR')}`;
        } catch (e) {
            dateEl.textContent = '';
        }
    }
}

// ===================================================================
// Painel de Controle (Perfil)
// ===================================================================

async function carregarPerfil() {
    try {
        const resp = await fetch("/api/profile");
        if (resp.status === 401) { realizarLogout(); return; }
        if (!resp.ok) return;

        const data = await resp.json();

        // Preenche formulário
        document.getElementById("profile-name").value = data.name || "";
        document.getElementById("profile-email").value = data.email || "";
        document.getElementById("profile-ai-provider").value = data.ai_provider || "";
        document.getElementById("profile-api-key").value = data.api_key || "";

        // Atualiza header com nome e email
        atualizarHeaderUsuario(data);
    } catch (e) {
        console.error("Erro ao carregar perfil:", e);
    }
}

async function salvarPerfil() {
    const name = document.getElementById("profile-name").value.trim();
    const email = document.getElementById("profile-email").value.trim();
    const msgEl = document.getElementById("profile-save-msg");

    try {
        const resp = await fetch("/api/profile", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ name, email })
        });
        if (resp.status === 401) { realizarLogout(); return; }
        if (!resp.ok) {
            const err = await resp.json();
            alert(err.detail || "Erro ao salvar dados.");
            return;
        }
        const data = await resp.json();
        atualizarHeaderUsuario(data);
        msgEl.classList.remove("hidden");
        setTimeout(() => msgEl.classList.add("hidden"), 3000);
    } catch (e) {
        console.error(e);
        alert("Erro de conexão.");
    }
}

async function salvarSenha() {
    const currentPassword = document.getElementById("profile-current-password").value;
    const newPassword = document.getElementById("profile-new-password").value;
    const msgEl = document.getElementById("password-save-msg");

    if (!currentPassword || !newPassword) {
        alert("Preencha todos os campos de senha.");
        return;
    }
    if (newPassword.length < 8) {
        alert("A nova senha deve ter no mínimo 8 caracteres.");
        return;
    }

    try {
        const resp = await fetch("/api/profile/password", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
        });
        if (resp.status === 401) { realizarLogout(); return; }
        if (!resp.ok) {
            const err = await resp.json();
            alert(err.detail || "Erro ao alterar senha.");
            return;
        }
        document.getElementById("profile-current-password").value = "";
        document.getElementById("profile-new-password").value = "";
        msgEl.classList.remove("hidden");
        setTimeout(() => msgEl.classList.add("hidden"), 3000);
    } catch (e) {
        console.error(e);
        alert("Erro de conexão.");
    }
}

function initMfaReset() {
    const btnReset = document.getElementById("btn-mfa-reset");
    const btnConfirm = document.getElementById("btn-mfa-confirm");
    const btnCancel = document.getElementById("btn-mfa-cancel");
    const btnGoogle = document.getElementById("btn-mfa-google");
    if (!btnReset || !btnConfirm || !btnCancel) return;

    const passwordInput = document.getElementById("profile-mfa-password");
    const stepPassword = document.getElementById("mfa-reset-step-password");
    const stepSetup = document.getElementById("mfa-reset-step-setup");
    const qrImg = document.getElementById("mfa-reset-qr");
    const secretInput = document.getElementById("mfa-reset-secret");
    const codeInput = document.getElementById("mfa-reset-code");
    const msgEl = document.getElementById("mfa-reset-msg");

    const limparSetup = () => {
        qrImg.src = "";
        qrImg.style.display = "";
        secretInput.value = "";
        codeInput.value = "";
        stepSetup.classList.add("hidden");
        stepPassword.classList.remove("hidden");
    };

    const exibirMensagem = (texto) => {
        msgEl.textContent = texto;
        msgEl.classList.remove("hidden");
        setTimeout(() => msgEl.classList.add("hidden"), 5000);
    };

    const solicitarNovoQr = async (payload) => {
        btnReset.disabled = true;
        try {
            const resp = await fetch("/api/profile/mfa/reset", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            if (resp.status === 401) { realizarLogout(); return; }
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.detail || "Não foi possível gerar o novo QR Code.");

            passwordInput.value = "";
            secretInput.value = data.totp_secret || "";
            qrImg.src = data.qr_data_uri || "";
            qrImg.style.display = data.qr_data_uri ? "" : "none";
            stepPassword.classList.add("hidden");
            stepSetup.classList.remove("hidden");
            msgEl.classList.add("hidden");
            codeInput.focus();
        } catch (e) {
            alert(e.message || "Erro de conexão.");
        } finally {
            btnReset.disabled = false;
        }
    };

    btnReset.addEventListener("click", () => {
        const password = passwordInput.value;
        if (!password) {
            alert("Informe sua senha atual.");
            return;
        }
        solicitarNovoQr({ password });
    });

    if (btnGoogle) {
        btnGoogle.addEventListener("click", () => {
            iniciarGoogleOAuth(async (code, state) => {
                btnGoogle.disabled = true;
                try {
                    const resp = await fetch("/api/auth/mfa/google", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ code, state })
                    });
                    if (resp.status === 401) { realizarLogout(); return; }
                    const data = await resp.json();
                    if (!resp.ok) throw new Error(data.detail || "Não foi possível validar a conta Google.");
                    await solicitarNovoQr({ via_google: true });
                } catch (e) {
                    alert(e.message || "Erro de conexão.");
                } finally {
                    btnGoogle.disabled = false;
                }
            });
        });
    }

    btnConfirm.addEventListener("click", async () => {
        const code = codeInput.value.trim();
        if (!/^\d{6}$/.test(code)) {
            alert("Informe o código de 6 dígitos do novo autenticador.");
            return;
        }

        btnConfirm.disabled = true;
        try {
            const resp = await fetch("/api/profile/mfa/confirm", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code })
            });
            if (resp.status === 401) { realizarLogout(); return; }
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.detail || "Não foi possível confirmar o novo 2FA.");

            limparSetup();
            exibirMensagem(data.message || "Novo 2FA ativado!");
        } catch (e) {
            alert(e.message || "Erro de conexão.");
        } finally {
            btnConfirm.disabled = false;
        }
    });

    btnCancel.addEventListener("click", () => {
        // Descarta o segredo pendente no servidor (se a requisição falhar, o
        // pendente expira sozinho em alguns minutos).
        fetch("/api/profile/mfa/cancel", { method: "POST" }).catch(() => {});
        limparSetup();
        msgEl.classList.add("hidden");
    });

    codeInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") btnConfirm.click();
    });
}

async function salvarConfigAI() {
    const provider = document.getElementById("profile-ai-provider").value;
    const apiKeyField = document.getElementById("profile-api-key");
    const apiKey = apiKeyField.value.trim();
    const msgEl = document.getElementById("ai-save-msg");

    // O backend devolve a chave mascarada (ex.: ••••abcd). Se o campo ainda
    // contém o valor mascarado, o usuário não digitou chave nova: omite
    // api_key do payload para manter a chave atual.
    const body = { ai_provider: provider };
    if (!apiKey.includes("••••")) {
        body.api_key = apiKey; // vazio remove a chave; preenchido atualiza
    }

    try {
        const resp = await fetch("/api/profile/ai-config", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        });
        if (resp.status === 401) { realizarLogout(); return; }
        if (!resp.ok) {
            const err = await resp.json();
            alert(err.detail || "Erro ao salvar configuração de IA.");
            return;
        }
        msgEl.classList.remove("hidden");
        setTimeout(() => msgEl.classList.add("hidden"), 3000);
    } catch (e) {
        console.error(e);
        alert("Erro de conexão.");
    }
}

async function excluirConta() {
    const confirmMsg = "ATENÇÃO! Esta ação é IRREVERSÍVEL.\n\n"
        + "Todos os seus dados financeiros, investimentos, configurações e insights serão PERMANENTEMENTE EXCLUÍDOS.\n\n"
        + "Tem certeza absoluta que deseja excluir sua conta?";

    if (!confirm(confirmMsg)) return;
    if (!confirm("Clique em OK mais uma vez para confirmar a exclusão definitiva da sua conta.")) return;

    exibirLoading(true);
    try {
        const resp = await fetch("/api/profile", {
            method: "DELETE"
        });
        if (!resp.ok) {
            const err = await resp.json();
            alert(err.detail || "Erro ao excluir conta.");
            return;
        }
        alert("Conta excluída permanentemente.");
        // O servidor invalida a sessão e remove o cookie (HttpOnly)
        localStorage.clear();
        window.location.reload();
    } catch (e) {
        console.error(e);
        alert("Erro de conexão ao excluir conta.");
    } finally {
        exibirLoading(false);
    }
}

function atualizarHeaderUsuario(data) {
    const userInfo = document.getElementById("user-info");
    const nameDisplay = document.getElementById("user-name-display");
    const emailDisplay = document.getElementById("user-email-display");
    const btnProfile = document.getElementById("btn-profile");

    if (data.name || data.email) {
        userInfo.classList.remove("hidden");
        nameDisplay.textContent = data.name || "";
        emailDisplay.textContent = data.email || "";
    } else {
        userInfo.classList.add("hidden");
    }

    if (btnProfile) {
        btnProfile.classList.remove("hidden");
    }
}

function initPerfil() {
    const btnSave = document.getElementById("btn-save-profile");
    const btnPassword = document.getElementById("btn-save-password");
    const btnAiConfig = document.getElementById("btn-save-ai-config");
    const btnDelete = document.getElementById("btn-delete-account");
    const deleteConfirm = document.getElementById("profile-delete-confirm");

    if (btnSave) btnSave.addEventListener("click", salvarPerfil);
    if (btnPassword) btnPassword.addEventListener("click", salvarSenha);
    if (btnAiConfig) btnAiConfig.addEventListener("click", salvarConfigAI);

    if (btnDelete && deleteConfirm) {
        deleteConfirm.addEventListener("change", () => {
            btnDelete.disabled = !deleteConfirm.checked;
        });
        btnDelete.addEventListener("click", excluirConta);
    }

    // Botões de atalho no header
    const btnProfile = document.getElementById("btn-profile");
    if (btnProfile) {
        btnProfile.addEventListener("click", () => ativarAba('tab-perfil'));
    }

    const btnPerfilRedirect = document.getElementById("btn-perfil-redirect");
    if (btnPerfilRedirect) {
        btnPerfilRedirect.addEventListener("click", () => ativarAba('tab-perfil'));
    }

    initMfaReset();
}

function initInsights() {
    const btnFinancial = document.getElementById("btn-generate-financial-insight");
    const btnInvestment = document.getElementById("btn-generate-investment-insight");

    if (btnFinancial) {
        btnFinancial.addEventListener("click", gerarInsightFinanceiro);
    }
    if (btnInvestment) {
        btnInvestment.addEventListener("click", gerarInsightInvestimento);
    }
}

// Hook para carregar insights e perfil junto com dados
const originalCarregarDadosDoAno = carregarDadosDoAno;
carregarDadosDoAno = async function () {
    await originalCarregarDadosDoAno();
    carregarInsightFinanceiro();
    carregarPerfil();
};

const originalCarregarInvestments = carregarInvestments;
carregarInvestments = async function () {
    await originalCarregarInvestments();
    carregarInsightInvestimento();
};

// Inicialização unificada
document.addEventListener("DOMContentLoaded", () => {
    inicializarTema();
    inicializarSeletores();
    configurarEventListeners();
    initInvestments();
    initSettings();
    initPerfil();
    initInsights();
    verificarAutenticacao();
});
