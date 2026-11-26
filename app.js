
const lista = document.getElementById('lista-categoria')
const formulario = document.getElementById('form-categoria')
const campoDescricao = document.getElementById('descricao')
const mensagem = document.getElementById('mensagem')

let categorias = []
let itemEmEdicao = null


// =====================================
// FUNÇÃO PARA REALIZAR REQUISIÇÕES
// =====================================

async function requisicaoAPI(url, opcoes = {}) {

    let resposta

    try {

        resposta = await fetch(url, opcoes)

    } catch (erro) {

        throw new Error('Não foi possível conectar ao servidor')
    }

    const texto = await resposta.text()

    let dados

    try {

        dados = texto ? JSON.parse(texto) : {}

    } catch {

        throw new Error(
            `O servidor não retornou JSON. HTTP ${resposta.status}: ${texto.slice(0, 120)}`
        )
    }

    if (!resposta.ok) {

        throw new Error(
            dados.erro || `Erro HTTP ${resposta.status}`
        )
    }

    return dados
}


// =====================================
// MOSTRAR MENSAGENS
// =====================================

function mostrarMensagem(texto, tipo = 'sucesso') {

    mensagem.textContent = texto

    mensagem.className = `mensagem mensagem-${tipo}`
}


// =====================================
// GET - CARREGAR CATEGORIAS
// =====================================

async function carregarCategorias() {

    try {

        const dados = await requisicaoAPI('/api/categorias')

        if (!Array.isArray(dados)) {
            throw new Error('Resposta inválida ao carregar categorias')
        }

        categorias = dados

        renderizarLista()

    } catch (error) {

        console.error(error)

        categorias = []
        renderizarLista()

        mostrarMensagem(
            `Erro ao carregar categorias: ${error.message}`,
            'erro'
        )
    }
}


// =====================================
// RENDERIZAR LISTA
// =====================================

function renderizarLista() {

    lista.innerHTML = ''

    if (categorias.length === 0) {

        const item = document.createElement('li')

        item.className = 'lista-vazia'
        item.textContent = 'Nenhuma categoria cadastrada'

        lista.appendChild(item)

        return
    }

    for (const categoria of categorias) {

        const item = String(categoria.id_categoria) === String(itemEmEdicao)
            ? criarItemEdicao(categoria)
            : criarItemVisualizacao(categoria)

        lista.appendChild(item)
    }
}


// =====================================
// ITEM EM MODO DE VISUALIZAÇÃO
// =====================================

function criarItemVisualizacao(categoria) {

    const item = document.createElement('li')

    item.className = 'categoria-item'

    const info = document.createElement('span')

    info.className = 'categoria-info'

    info.textContent =
        `#${categoria.id_categoria} - ${categoria.descricao}`


    // Botão editar
    const btnEditar = document.createElement('button')

    btnEditar.type = 'button'
    btnEditar.textContent = 'Editar'
    btnEditar.className = 'btn btn-editar'

    btnEditar.addEventListener('click', () => {

        itemEmEdicao = categoria.id_categoria

        renderizarLista()
    })


    // Botão excluir
    const btnExcluir = document.createElement('button')

    btnExcluir.type = 'button'
    btnExcluir.textContent = 'Excluir'
    btnExcluir.className = 'btn btn-excluir'

    btnExcluir.addEventListener('click', () => {

        excluirCategoria(categoria)
    })


    const acoes = document.createElement('div')

    acoes.className = 'categoria-acoes'

    acoes.append(btnEditar, btnExcluir)

    item.append(info, acoes)

    return item
}


// =====================================
// POST - CADASTRAR CATEGORIA
// =====================================

formulario.addEventListener('submit', async (evento) => {

    evento.preventDefault()

    const descricao = campoDescricao.value.trim()

    if (!descricao) {

        mostrarMensagem('Informe a descrição da categoria', 'erro')

        return
    }

    try {

        const dados = await requisicaoAPI('/api/categorias', {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                descricao: descricao
            })

        })

        mostrarMensagem(
            `Categoria "${dados.descricao}" cadastrada com sucesso!`
        )

        campoDescricao.value = ''

        await carregarCategorias()

    } catch (error) {

        console.error(error)

        mostrarMensagem(error.message, 'erro')
    }

})


// =====================================
// ITEM EM MODO DE EDIÇÃO
// =====================================

function criarItemEdicao(categoria) {

    const item = document.createElement('li')

    item.className = 'categoria-item categoria-item-edicao'


    // Campo de edição
    const input = document.createElement('input')

    input.type = 'text'
    input.value = categoria.descricao
    input.className = 'input-edicao'


    // Botão salvar
    const btnSalvar = document.createElement('button')

    btnSalvar.type = 'button'
    btnSalvar.textContent = 'Salvar'
    btnSalvar.className = 'btn btn-salvar'

    btnSalvar.addEventListener('click', () => {

        salvarEdicao(categoria, input.value)
    })


    // Botão cancelar
    const btnCancelar = document.createElement('button')

    btnCancelar.type = 'button'
    btnCancelar.textContent = 'Cancelar'
    btnCancelar.className = 'btn btn-cancelar'

    btnCancelar.addEventListener('click', () => {

        itemEmEdicao = null

        renderizarLista()
    })


    const acoes = document.createElement('div')

    acoes.className = 'categoria-acoes'

    acoes.append(btnSalvar, btnCancelar)

    item.append(input, acoes)

    input.focus()

    return item
}


// =====================================
// PUT - SALVAR EDIÇÃO
// =====================================

async function salvarEdicao(categoria, novaDescricao) {

    const descricao = novaDescricao.trim()

    if (!descricao) {

        mostrarMensagem('Informe uma descrição válida', 'erro')

        return
    }

    try {

        const dados = await requisicaoAPI(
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

        mostrarMensagem(
            `Categoria "${dados.descricao}" atualizada com sucesso!`
        )

        itemEmEdicao = null

        await carregarCategorias()

    } catch (error) {

        console.error(error)

        mostrarMensagem(error.message, 'erro')
    }
}


// =====================================
// DELETE - EXCLUIR CATEGORIA
// =====================================

async function excluirCategoria(categoria) {

    const confirmar = confirm(
        `Deseja excluir a categoria "${categoria.descricao}"?`
    )

    if (!confirmar) return

    try {

        await requisicaoAPI(
            `/api/categorias/${categoria.id_categoria}`,
            {
                method: 'DELETE'
            }
        )

        mostrarMensagem('Categoria excluída com sucesso!')

        await carregarCategorias()

    } catch (error) {

        console.error(error)

        mostrarMensagem(error.message, 'erro')
    }
}


// =====================================
// INICIAR A APLICAÇÃO
// =====================================

carregarCategorias()
