
    // ==========================================
    // 1. ELEMENTOS DO HTML
    // ==========================================

    // Pegamos os elementos da página através de seus IDs.

    const lista = document.getElementById('lista-categoria')

    const formulario = document.getElementById('form-categoria')

    const campoDescricao = document.getElementById('descricao')

    const mensagem = document.getElementById('mensagem')


    // ==========================================
    // 2. VARIÁVEIS DO SISTEMA
    // ==========================================

    // Armazena todas as categorias recebidas do servidor.

    let categorias = []

    // Armazena o ID da categoria que está sendo editada.
    // null significa que nenhuma categoria está em edição.

    let itemEmEdicao = null


    // ==========================================
    // 3. FUNÇÃO PARA CONVERSAR COM O SERVIDOR
    // ==========================================

    // Essa função centraliza as requisições HTTP.
    //
    // URL: endereço que queremos acessar.
    // opcoes: método HTTP, cabeçalhos e corpo da requisição.

    async function requisicaoAPI(url, opcoes = {}) {

        // Envia a requisição para o servidor.

        let resposta

        try {

            resposta = await fetch(url, opcoes)

        } catch (erro) {

            throw new Error('Não foi possível conectar ao servidor')

        }


        // Transforma a resposta em texto primeiro.

        const texto = await resposta.text()

        let dados


        // Tentamos converter o texto para JSON.

        try {

            dados = texto ? JSON.parse(texto) : {}

        } catch {

            throw new Error(
                `O servidor não retornou JSON. Status: ${resposta.status}. Resposta: ${texto.slice(0, 100)}`
            )

        }


        // Se a requisição falhou, mostramos o erro enviado pelo servidor.

        if (!resposta.ok) {

            throw new Error(
                dados.erro || `Erro HTTP ${resposta.status}`
            )

        }


        return dados

    }


    // ==========================================
    // 4. MOSTRAR MENSAGENS NA TELA
    // ==========================================

    // tipo pode ser "sucesso" ou "erro".

    function mostrarMensagem(texto, tipo = 'sucesso') {

        mensagem.textContent = texto

        mensagem.className = `mensagem mensagem-${tipo}`

    }


    // ==========================================
    // 5. BUSCAR CATEGORIAS NO SERVIDOR
    // ==========================================

    async function carregarCategorias() {

        try {

            // GET solicita a lista de categorias.

            categorias = await requisicaoAPI('/api/categorias')

            // Verifica se recebemos uma lista.

            if (!Array.isArray(categorias)) {

                throw new Error('O servidor retornou uma lista inválida')

            }

            // Atualiza os elementos da página.

            renderizarLista()

        } catch (erro) {

            console.error(erro)

            categorias = []

            renderizarLista()

            mostrarMensagem(
                `Erro ao carregar categorias: ${erro.message}`,
                'erro'
            )

        }

    }


    // ==========================================
    // 6. MOSTRAR AS CATEGORIAS NA TELA
    // ==========================================

    function renderizarLista() {

        // Apaga o conteúdo anterior da lista.

        lista.innerHTML = ''


        // Se não existem categorias, mostramos uma mensagem.

        if (categorias.length === 0) {

            const item = document.createElement('li')

            item.className = 'lista-vazia'

            item.textContent = 'Nenhuma categoria cadastrada'

            lista.appendChild(item)

            return

        }


        // Percorre todas as categorias recebidas do servidor.

        for (const [indice, categoria] of categorias.entries()) {

            let item

            // Verifica se a categoria atual está sendo editada.

            if (String(categoria.id_categoria) === String(itemEmEdicao)) {

                item = criarItemEdicao(categoria)

            } else {

                item = criarItemVisualizacao(categoria, indice)

            }

            // Adiciona o item criado dentro da lista HTML.

            lista.appendChild(item)

        }

    }


    // ==========================================
    // 7. CRIAR ITEM NORMAL DA LISTA
    // ==========================================

    function criarItemVisualizacao(categoria, numeroExibicao) {

        // Cria o elemento que representa uma categoria.

        const item = document.createElement('li')

        item.className = 'categoria-item'


        // Cria o texto com ID e descrição.

        const info = document.createElement('span')

        info.className = 'categoria-info'

        info.textContent =
            `#${numeroExibicao} - ${categoria.descricao}`


        // ==================================
        // BOTÃO EDITAR
        // ==================================

        const btnEditar = document.createElement('button')

        btnEditar.type = 'button'

        btnEditar.textContent = 'Editar'

        btnEditar.className = 'btn btn-editar'

        // Quando clicamos, mudamos o ID que está sendo editado.

        btnEditar.addEventListener('click', function () {

            itemEmEdicao = categoria.id_categoria

            renderizarLista()

        })


        // ==================================
        // BOTÃO EXCLUIR
        // ==================================

        const btnExcluir = document.createElement('button')

        btnExcluir.type = 'button'

        btnExcluir.textContent = 'Excluir'

        btnExcluir.className = 'btn btn-excluir'

        btnExcluir.addEventListener('click', function () {

            excluirCategoria(categoria)

        })


        // Agrupa os botões em uma div.

        const acoes = document.createElement('div')

        acoes.className = 'categoria-acoes'

        acoes.append(btnEditar, btnExcluir)


        // Junta todas as partes do item.

        item.append(info, acoes)

        return item

    }


    // ==========================================
    // 8. CADASTRAR UMA NOVA CATEGORIA
    // ==========================================

    // O evento submit acontece quando enviamos o formulário.

    formulario.addEventListener('submit', async function (evento) {

        // Impede que a página seja recarregada.

        evento.preventDefault()


        // Captura a descrição digitada.

        const descricao = campoDescricao.value.trim()


        // Verifica se o usuário digitou alguma coisa.

        if (!descricao) {

            mostrarMensagem('Informe a descrição da categoria', 'erro')

            return

        }


        try {

            // POST envia os dados para o servidor cadastrar.

            const novaCategoria = await requisicaoAPI(
                '/api/categorias',
                {

                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({

                        descricao: descricao

                    })

                }
            )


            // Limpa o campo depois do cadastro.

            campoDescricao.value = ''


            // Atualiza a lista.

            await carregarCategorias()


            mostrarMensagem(
                `Categoria "${novaCategoria.descricao}" cadastrada com sucesso!`
            )

        } catch (erro) {

            console.error(erro)

            mostrarMensagem(erro.message, 'erro')

        }

    })


    // ==========================================
    // 9. CRIAR ITEM EM MODO DE EDIÇÃO
    // ==========================================

    function criarItemEdicao(categoria) {

        const item = document.createElement('li')

        item.className = 'categoria-item categoria-item-edicao'


        // Cria um campo que já vem preenchido
        // com a descrição atual da categoria.

        const input = document.createElement('input')

        input.type = 'text'

        input.value = categoria.descricao

        input.className = 'input-edicao'


        // ==================================
        // BOTÃO SALVAR
        // ==================================

        const btnSalvar = document.createElement('button')

        btnSalvar.type = 'button'

        btnSalvar.textContent = 'Salvar'

        btnSalvar.className = 'btn btn-salvar'

        btnSalvar.addEventListener('click', function () {

            salvarEdicao(categoria, input.value)

        })


        // ==================================
        // BOTÃO CANCELAR
        // ==================================

        const btnCancelar = document.createElement('button')

        btnCancelar.type = 'button'

        btnCancelar.textContent = 'Cancelar'

        btnCancelar.className = 'btn btn-cancelar'

        btnCancelar.addEventListener('click', function () {

            // Cancela a edição.

            itemEmEdicao = null

            renderizarLista()

        })


        // Agrupa os botões.

        const acoes = document.createElement('div')

        acoes.className = 'categoria-acoes'

        acoes.append(btnSalvar, btnCancelar)


        item.append(input, acoes)

        // Coloca o cursor dentro do campo de edição.

        input.focus()

        return item

    }


    // ==========================================
    // 10. SALVAR A EDIÇÃO
    // ==========================================

    async function salvarEdicao(categoria, novaDescricao) {

        const descricao = novaDescricao.trim()


        if (!descricao) {

            mostrarMensagem('Informe uma descrição válida', 'erro')

            return

        }


        try {

            // PUT atualiza uma categoria existente.
            // O ID identifica qual categoria será modificada.

            const categoriaAtualizada = await requisicaoAPI(
                `/api/categorias/${categoria.id_categoria}`,
                {

                    method: 'PUT',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({

                        descricao: descricao

                    })

                }
            )


            // Sai do modo de edição.

            itemEmEdicao = null


            // Atualiza a lista com os novos dados.

            await carregarCategorias()


            mostrarMensagem(
                `Categoria "${categoriaAtualizada.descricao}" atualizada com sucesso!`
            )

        } catch (erro) {

            console.error(erro)

            mostrarMensagem(erro.message, 'erro')

        }

    }


    // ==========================================
    // 11. EXCLUIR UMA CATEGORIA
    // ==========================================

    async function excluirCategoria(categoria) {

        // Pergunta se o usuário realmente deseja excluir.

        const confirmar = confirm(
            `Deseja excluir a categoria "${categoria.descricao}"?`
        )


        // Se o usuário cancelar, a função termina.

        if (!confirmar) return


        try {

            // DELETE solicita a exclusão pelo ID.

            await requisicaoAPI(
                `/api/categorias/${categoria.id_categoria}`,
                {

                    method: 'DELETE'

                }
            )


            // Atualiza a lista depois da exclusão.

            await carregarCategorias()


            mostrarMensagem('Categoria excluída com sucesso!')

        } catch (erro) {

            console.error(erro)

            mostrarMensagem(erro.message, 'erro')

        }

    }


    // ==========================================
    // 12. INICIAR O SISTEMA
    // ==========================================

    // Quando o arquivo é carregado pelo navegador,
    // buscamos as categorias automaticamente.

    carregarCategorias()
