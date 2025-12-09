// ============================================================================
// Todo o JS só começa a rodar depois que o HTML estiver carregado
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {

    // =========================================================================
    // 🔒 1. SISTEMA DE SEGURANÇA (AUTH GUARD)
    // =========================================================================
    
    const path = window.location.href;                          // Captura o link atual
    const ehPaginaLogin = path.includes('login.html');          // Verifica se está na página de login
    const usuarioLogado = JSON.parse(localStorage.getItem('usuarioLogado')); // Busca o login salvo

    // Se não está logado e não está no login → Redireciona para o login
    if (!usuarioLogado && !ehPaginaLogin) {
        alert('Acesso restrito! Você precisa fazer login ou cadastro primeiro.');
        window.location.href = 'login.html';
        return; // Impede execução do restante
    }

    // Se está logado e tenta acessar login → Redireciona para index.html
    if (usuarioLogado && ehPaginaLogin) {
        window.location.href = 'index.html';
        return;
    }

    // Apenas exibe no console quem está ativo
    if (usuarioLogado && !ehPaginaLogin) {
        console.log("Usuário ativo:", usuarioLogado.nome);
    }

    // Lógica do botão "Sair"
    const btnLogout = document.getElementById('btn-logout');
    if (btnLogout) {
        btnLogout.addEventListener('click', (e) => {
            e.preventDefault();

            if (confirm(`Até logo, ${usuarioLogado.nome}. Deseja realmente sair?`)) {
                localStorage.removeItem('usuarioLogado'); // Remove sessão
                window.location.href = 'login.html';
            }
        });
    }

    // =========================================================================
    // 💾 2. SISTEMA DE DADOS
    // =========================================================================

    // Carrega registros do localStorage
    function loadRegistros() {
        try {
            const data = localStorage.getItem('pontosRegistrados');
            return data ? JSON.parse(data) : [];
        } catch (e) {
            return [];
        }
    }

    // Salva registros no localStorage
    function saveRegistros(registros) {
        localStorage.setItem('pontosRegistrados', JSON.stringify(registros));
    }

    // Formata data ISO para visual (pt-BR)
    function formatarDataVisual(isoString) {
        if (!isoString) return "--/--/--";
        return new Date(isoString).toLocaleString('pt-BR');
    }

    // Converte milissegundos em formato HH:MM:SS
    function msParaTempo(duration) {
        let seconds = Math.floor((duration / 1000) % 60);
        let minutes = Math.floor((duration / (1000 * 60)) % 60);
        let hours = Math.floor((duration / (1000 * 60 * 60)));

        hours = hours < 10 ? "0" + hours : hours;
        minutes = minutes < 10 ? "0" + minutes : minutes;
        seconds = seconds < 10 ? "0" + seconds : seconds;

        return hours + ":" + minutes + ":" + seconds;
    }

    // =========================================================================
    // ⏰ 3. PÁGINA DE REGISTRO DE PONTO (index.html)
    // =========================================================================

    if (document.getElementById('form-ponto')) {

        const formPonto = document.getElementById('form-ponto');  
        const matriculaInput = document.getElementById('matricula'); 
        const tipoRegistroSelect = document.getElementById('tipoRegistro'); 
        const dataHoraAtualInput = document.getElementById('dataHoraAtual'); 
        const tabelaBody = document.querySelector('#tabela-registros tbody');

        // Relógio que atualiza o horário a cada segundo
        setInterval(() => {
            dataHoraAtualInput.value = new Date().toLocaleString('pt-BR');
        }, 1000);

        let registros = loadRegistros();

        // Define o ID do próximo registro com base no maior já existente
        let registroID =
            registros.length > 0
                ? Math.max(...registros.map(r => r.id)) + 1
                : 1;

        // Atualiza tabela com os registros mais recentes
        function atualizarTabela() {
            tabelaBody.innerHTML = '';

            if (registros.length === 0) {
                tabelaBody.innerHTML = '<tr><td colspan="3">Nenhum registro hoje.</td></tr>';
                return;
            }

            // Pega somente os últimos 10
            const ultimos = registros.slice(-10).reverse();

            ultimos.forEach(registro => {
                const newRow = tabelaBody.insertRow();
                newRow.insertCell().textContent = registro.id;
                newRow.insertCell().textContent =
                    registro.tipo.charAt(0).toUpperCase() + registro.tipo.slice(1);
                newRow.insertCell().textContent = formatarDataVisual(registro.dataHoraISO);
            });
        }

        // Evento ao registrar ponto
        formPonto.addEventListener('submit', function (event) {
            event.preventDefault();

            // Cria o novo registro
            const novoRegistro = {
                id: registroID++,
                matricula: matriculaInput.value,
                usuarioNome: usuarioLogado.nome, // SALVA o nome do usuário no registro
                usuarioEmail: usuarioLogado.email,
                tipo: tipoRegistroSelect.value,
                dataHoraISO: new Date().toISOString()
            };

            registros.push(novoRegistro);  // Adiciona ao array
            saveRegistros(registros);      // Salva no localStorage
            atualizarTabela();             // Atualiza tabela

            alert(`Ponto registrado para ${usuarioLogado.nome}!`);

            tipoRegistroSelect.value = ''; // Limpa select
        });

        atualizarTabela(); // Atualiza ao carregar página
    }

    // =========================================================================
    // 📊 4. PÁGINA DE RELATÓRIOS (relatorios.html)
    // =========================================================================
    
    window.gerarRelatorio = function () {

        const registros = loadRegistros(); 
        const container = document.getElementById('relatorio-container');
        container.innerHTML = ''; // Limpa antes de carregar novamente

        if (registros.length === 0) {
            container.innerHTML = '<p class="aviso-vazio">Sem dados para exibir.</p>';
            return;
        }

        const porFuncionario = {}; // Agrupa por matrícula

        registros.forEach(r => {
            if (!porFuncionario[r.matricula]) porFuncionario[r.matricula] = [];
            porFuncionario[r.matricula].push(r);
        });

        // Para cada funcionário criado um card
        for (const matricula in porFuncionario) {

            const regs = porFuncionario[matricula].sort(
                (a, b) => new Date(a.dataHoraISO) - new Date(b.dataHoraISO)
            );

            const nomeFuncionario = regs[0].usuarioNome || "Nome não identificado";

            let saldoMs = 0;
            let inconsistencias = 0;

            // Calcula horas trabalhadas
            for (let i = 0; i < regs.length; i++) {

                const atual = regs[i];
                const proximo = regs[i + 1];

                const ehEntrada = ['entrada', 'retorno-almoco'].includes(atual.tipo);

                if (ehEntrada) {
                    if (proximo && ['saida', 'saida-almoco'].includes(proximo.tipo)) {

                        // Calcula diferença entre entrada e saída
                        saldoMs += new Date(proximo.dataHoraISO) - new Date(atual.dataHoraISO);

                        i++; // Pula o próximo porque já foi usado
                    } else {
                        inconsistencias++; // Entrada sem saída ou erro
                    }
                }
            }

            // Criação do card HTML
            const card = document.createElement('div');
            card.className = 'relatorio-card';

            card.innerHTML = `
                <h3>👤 ${nomeFuncionario} <span style="font-size:0.7em; color:#666;">(Matrícula: ${matricula})</span></h3>
                <p>Horas Totais: <span class="horas-trabalhadas">${msParaTempo(saldoMs)}</span></p>
                <p>Pendências: <span class="ausencias">${inconsistencias > 0 ? inconsistencias + ' entradas sem saída' : 'Nenhuma'}</span></p>
                <details>
                    <summary>Ver Registros</summary>
                    <ul>
                        ${regs.map(r => `<li>${formatarDataVisual(r.dataHoraISO)} - ${r.tipo}</li>`).join('')}
                    </ul>
                </details>
            `;

            container.appendChild(card);
        }
    };

    // Botão de limpar dados
    const btnLimpar = document.getElementById('btn-limpar-dados');
    if (btnLimpar) {
        btnLimpar.addEventListener('click', () => {
            if (confirm('Cuidado! Isso apagará todo o histórico de pontos. Confirmar?')) {
                localStorage.removeItem('pontosRegistrados');
                location.reload();
            }
        });
    }

    // =========================================================================
    // 🔑 5. PÁGINA DE LOGIN E CADASTRO (login.html)
    // =========================================================================

    if (ehPaginaLogin) {

        const tabs = document.querySelectorAll('.tab-button');
        const forms = document.querySelectorAll('.auth-form');

        // Alternar entre abas (Login / Cadastro)
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const target = tab.getAttribute('data-tab');

                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                forms.forEach(f => f.classList.remove('active'));
                document.getElementById(`form-${target}`).classList.add('active');
            });
        });

        // VERIFICAÇÃO DE SENHAS NO CADASTRO
        const senhaInput = document.getElementById('cadastro-senha');
        const confirmarInput = document.getElementById('cadastro-confirmar-senha');
        const erroSenha = document.getElementById('erro-senha');

        function checarSenhas() {
            if (confirmarInput.value === "") return;

            if (senhaInput.value !== confirmarInput.value) {
                erroSenha.style.display = 'block';
                confirmarInput.setCustomValidity('Senhas diferentes');
            } else {
                erroSenha.style.display = 'none';
                confirmarInput.setCustomValidity('');
            }
        }

        if (senhaInput) {
            senhaInput.addEventListener('input', checarSenhas);
            confirmarInput.addEventListener('input', checarSenhas);
        }

        // FORMULÁRIO DE CADASTRO
        const formCadastro = document.getElementById('form-cadastro');

        formCadastro.addEventListener('submit', (e) => {
            e.preventDefault();
            checarSenhas();

            if (!formCadastro.checkValidity()) return;

            const nome = document.getElementById('cadastro-nome').value;
            const email = document.getElementById('cadastro-email').value;
            const senha = document.getElementById('cadastro-senha').value;

            const users = JSON.parse(localStorage.getItem('usuariosCadastrados') || '[]');

            if (users.find(u => u.email === email)) {
                alert('E-mail já cadastrado!');
                return;
            }

            // Adiciona novo usuário
            users.push({ nome, email, senha });

            localStorage.setItem('usuariosCadastrados', JSON.stringify(users));

            alert('Cadastro Sucesso! Faça Login agora.');

            // Alterna para aba de login
            document.querySelector('[data-tab="login"]').click();

            formCadastro.reset();
        });

        // FORMULÁRIO DE LOGIN
        const formLogin = document.getElementById('form-login');

        formLogin.addEventListener('submit', (e) => {
            e.preventDefault();

            const email = document.getElementById('login-email').value;
            const senha = document.getElementById('login-senha').value;

            const users = JSON.parse(localStorage.getItem('usuariosCadastrados') || '[]');

            const usuarioValido = users.find(u => u.email === email && u.senha === senha);

            if (usuarioValido) {
                localStorage.setItem('usuarioLogado', JSON.stringify(usuarioValido));
                window.location.href = 'index.html';
            } else {
                alert('E-mail ou senha incorretos.');
            }
        });
    }
});
