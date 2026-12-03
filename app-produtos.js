const listaProdutos = document.getElementById('lista-produtos')
const formularioProdutos = document.getElementById('form-produtos')
const campoDescricaoProdutos = document.getElementById('descricao-produtos')
const mensagemProdutos = document.getElementById('mensagem-produtos')

let produtos = []
let itemEmEdicao = null

async function requisicaoAPI(url, opcoes = {}) {
    let resposta

    try {
        resposta = await fetch(url, opcoes)
    } catch {
        throw new Error('Não foi possível conectar ao servidor')
    }

    const texto = await resposta.text()
    let dados

    try {
        dados = texto ? JSON.parse(texto) : {}
    } catch {
        throw new Error(`O servidor não retornou JSON. Status: ${resposta.status}`)
    }

    if (!resposta.ok) {
        throw new Error(dados.erro || `Erro HTTP ${resposta.status}`)
    }

    return dados
}

function mostrarMensagem(texto, tipo = 'sucesso') {
    mensagemProdutos.textContent = texto
    mensagemProdutos.className = `mensagem mensagem-${tipo}`
}

async function carregarProdutos() {
    try {
        const resultado = await requisicaoAPI('/api/produtos')

        if (!Array.isArray(resultado)) {
            throw new Error('O servidor retornou uma lista inválida')
        }

        produtos = resultado
        renderizarLista()
    } catch (erro) {
        console.error(erro)
        produtos = []
        renderizarLista()
        mostrarMensagem(`Erro ao carregar produtos: ${erro.message}`, 'erro')
    }
}

function renderizarLista() {
    listaProdutos.replaceChildren()

    if (produtos.length === 0) {
        const item = document.createElement('li')
        item.className = 'lista-vazia'
        item.textContent = 'Nenhum produto cadastrado'
        listaProdutos.appendChild(item)
        return
    }

    for (const produto of produtos) {
        const item = String(produto.id_produto) === String(itemEmEdicao)
            ? criarItemEdicao(produto)
            : criarItemVisualizacao(produto)
        listaProdutos.appendChild(item)
    }
}

function criarItemVisualizacao(produto) {
    const item = document.createElement('li')
    item.className = 'categoria-item'

    const info = document.createElement('span')
    info.className = 'categoria-info'
    info.textContent = `#${produto.id_produto} - ${produto.descricao}`

    const btnEditar = document.createElement('button')
    btnEditar.type = 'button'
    btnEditar.textContent = 'Editar'
    btnEditar.className = 'btn btn-editar'
    btnEditar.addEventListener('click', () => {
        itemEmEdicao = produto.id_produto
        renderizarLista()
    })

    const btnExcluir = document.createElement('button')
    btnExcluir.type = 'button'
    btnExcluir.textContent = 'Excluir'
    btnExcluir.className = 'btn btn-excluir'
    btnExcluir.addEventListener('click', () => excluirProduto(produto))

    const acoes = document.createElement('div')
    acoes.className = 'categoria-acoes'
    acoes.append(btnEditar, btnExcluir)
    item.append(info, acoes)
    return item
}

function criarItemEdicao(produto) {
    const item = document.createElement('li')
    item.className = 'categoria-item categoria-item-edicao'

    const input = document.createElement('input')
    input.type = 'text'
    input.value = produto.descricao
    input.className = 'input-edicao'
    input.setAttribute('aria-label', 'Descrição do produto')
    input.addEventListener('keydown', (evento) => {
        if (evento.key === 'Enter') salvarEdicao(produto, input.value)
        if (evento.key === 'Escape') cancelarEdicao()
    })

    const btnSalvar = document.createElement('button')
    btnSalvar.type = 'button'
    btnSalvar.textContent = 'Salvar'
    btnSalvar.className = 'btn btn-salvar'
    btnSalvar.addEventListener('click', () => salvarEdicao(produto, input.value))

    const btnCancelar = document.createElement('button')
    btnCancelar.type = 'button'
    btnCancelar.textContent = 'Cancelar'
    btnCancelar.className = 'btn btn-cancelar'
    btnCancelar.addEventListener('click', cancelarEdicao)

    const acoes = document.createElement('div')
    acoes.className = 'categoria-acoes'
    acoes.append(btnSalvar, btnCancelar)
    item.append(input, acoes)
    input.focus()
    return item
}

function cancelarEdicao() {
    itemEmEdicao = null
    renderizarLista()
}

formularioProdutos.addEventListener('submit', async (evento) => {
    evento.preventDefault()
    const descricao = campoDescricaoProdutos.value.trim()

    if (!descricao) {
        mostrarMensagem('Informe a descrição do produto', 'erro')
        campoDescricaoProdutos.focus()
        return
    }

    const botaoCadastrar = formularioProdutos.querySelector('[type="submit"]')
    botaoCadastrar.disabled = true

    try {
        const novoProduto = await requisicaoAPI('/api/produtos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ descricao })
        })

        formularioProdutos.reset()
        await carregarProdutos()
        mostrarMensagem(`Produto "${novoProduto.descricao}" cadastrado com sucesso!`)
    } catch (erro) {
        console.error(erro)
        mostrarMensagem(erro.message, 'erro')
    } finally {
        botaoCadastrar.disabled = false
    }
})

async function salvarEdicao(produto, novaDescricao) {
    const descricao = novaDescricao.trim()

    if (!descricao) {
        mostrarMensagem('Informe uma descrição válida', 'erro')
        return
    }

    try {
        const produtoAtualizado = await requisicaoAPI(
            `/api/produtos/${produto.id_produto}`,
            {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ descricao })
            }
        )

        itemEmEdicao = null
        await carregarProdutos()
        mostrarMensagem(`Produto "${produtoAtualizado.descricao}" atualizado com sucesso!`)
    } catch (erro) {
        console.error(erro)
        mostrarMensagem(erro.message, 'erro')
    }
}

async function excluirProduto(produto) {
    if (!confirm(`Deseja excluir o produto "${produto.descricao}"?`)) return

    try {
        await requisicaoAPI(`/api/produtos/${produto.id_produto}`, {
            method: 'DELETE'
        })

        if (String(itemEmEdicao) === String(produto.id_produto)) itemEmEdicao = null
        await carregarProdutos()
        mostrarMensagem('Produto excluído com sucesso!')
    } catch (erro) {
        console.error(erro)
        mostrarMensagem(erro.message, 'erro')
    }
}

carregarProdutos()
