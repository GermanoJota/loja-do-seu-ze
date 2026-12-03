const listaProdutos = document.getElementById('lista-produtos')
const formularioProdutos = document.getElementById('form-produtos')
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

function lerDadosFormulario(formulario) {
    const dados = new FormData(formulario)
    return {
        nome: String(dados.get('nome') || '').trim(),
        descricao: String(dados.get('descricao') || '').trim(),
        preco: String(dados.get('preco') || '').trim(),
        validade: String(dados.get('validade') || '').trim()
    }
}

function validarProduto(produto) {
    if (!produto.nome || !produto.descricao || !produto.preco) {
        return 'Preencha nome, descrição e preço do produto.'
    }

    if (produto.nome.length > 30 || produto.descricao.length > 200) {
        return 'O nome aceita até 30 caracteres e a descrição até 200.'
    }

    const precoTexto = produto.preco.replace(',', '.')
    if (!/^\d+(\.\d{1,2})?$/.test(precoTexto)) {
        return 'O preço deve ter no máximo duas casas decimais.'
    }

    const preco = Number(precoTexto)
    if (!Number.isFinite(preco) || preco < 0 || preco > 9999.99) {
        return 'Informe um preço entre R$ 0,00 e R$ 9.999,99.'
    }

    if (produto.validade) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(produto.validade)) {
            return 'Informe uma data de validade válida.'
        }

        const data = new Date(`${produto.validade}T00:00:00Z`)
        if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== produto.validade) {
            return 'Informe uma data de validade válida.'
        }
    }

    produto.preco = preco.toFixed(2)
    return ''
}

function formatarPreco(valor) {
    const preco = Number(valor)
    if (!Number.isFinite(preco)) return 'Preço indisponível'

    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(preco)
}

function formatarData(valor) {
    if (!valor) return 'Validade não informada'
    const data = new Date(`${String(valor).slice(0, 10)}T00:00:00`)
    if (Number.isNaN(data.getTime())) return String(valor)
    return new Intl.DateTimeFormat('pt-BR').format(data)
}

async function carregarProdutos() {
    try {
        const resultado = await requisicaoAPI('/api/produtos')
        if (!Array.isArray(resultado)) throw new Error('O servidor retornou uma lista inválida')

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

    for (const [indice, produto] of produtos.entries()) {
        const item = String(produto.id_produto) === String(itemEmEdicao)
            ? criarItemEdicao(produto)
            : criarItemVisualizacao(produto, indice)
        listaProdutos.appendChild(item)
    }
}

function criarItemVisualizacao(produto, numeroExibicao) {
    const item = document.createElement('li')
    item.className = 'categoria-item produto-item'

    const info = document.createElement('div')
    info.className = 'categoria-info produto-info'

    const nome = document.createElement('strong')
    nome.textContent = `#${numeroExibicao} · ${produto.nome || 'Produto sem nome'}`

    const descricao = document.createElement('span')
    descricao.textContent = produto.descricao || 'Sem descrição'

    const detalhes = document.createElement('span')
    detalhes.className = 'produto-detalhes'
    detalhes.textContent = `${formatarPreco(produto.preco)} · Validade: ${formatarData(produto.validade)}`

    info.append(nome, descricao, detalhes)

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

function criarCampoEdicao(rotulo, nome, valor, tipo = 'text') {
    const label = document.createElement('label')
    label.textContent = rotulo

    const input = document.createElement('input')
    input.type = tipo
    input.name = nome
    input.value = valor ?? ''
    input.required = nome !== 'validade'
    input.className = 'input-edicao'
    if (nome === 'nome') input.maxLength = 30
    if (nome === 'descricao') input.maxLength = 200
    if (tipo === 'number') {
        input.min = '0'
        input.max = '9999.99'
        input.step = '0.01'
    }

    label.appendChild(input)
    return { label, input }
}

function criarItemEdicao(produto) {
    const item = document.createElement('li')
    item.className = 'categoria-item categoria-item-edicao produto-item-edicao'

    const formulario = document.createElement('form')
    formulario.className = 'produto-campos produto-campos-edicao'

    const campos = [
        criarCampoEdicao('Nome', 'nome', produto.nome),
        criarCampoEdicao('Descrição', 'descricao', produto.descricao),
        criarCampoEdicao('Preço (R$)', 'preco', produto.preco, 'number'),
        criarCampoEdicao('Validade', 'validade', String(produto.validade || '').slice(0, 10), 'date')
    ]
    campos.forEach(({ label }) => formulario.appendChild(label))

    const btnSalvar = document.createElement('button')
    btnSalvar.type = 'submit'
    btnSalvar.textContent = 'Salvar'
    btnSalvar.className = 'btn btn-salvar'

    const btnCancelar = document.createElement('button')
    btnCancelar.type = 'button'
    btnCancelar.textContent = 'Cancelar'
    btnCancelar.className = 'btn btn-cancelar'
    btnCancelar.addEventListener('click', cancelarEdicao)

    const acoes = document.createElement('div')
    acoes.className = 'categoria-acoes produto-acoes-edicao'
    acoes.append(btnSalvar, btnCancelar)
    formulario.appendChild(acoes)

    formulario.addEventListener('submit', (evento) => {
        evento.preventDefault()
        salvarEdicao(produto, lerDadosFormulario(formulario))
    })

    item.appendChild(formulario)
    campos[0].input.focus()
    return item
}

function cancelarEdicao() {
    itemEmEdicao = null
    renderizarLista()
}

formularioProdutos.addEventListener('submit', async (evento) => {
    evento.preventDefault()
    const produto = lerDadosFormulario(formularioProdutos)
    const erroValidacao = validarProduto(produto)

    if (erroValidacao) {
        mostrarMensagem(erroValidacao, 'erro')
        return
    }

    const botaoCadastrar = formularioProdutos.querySelector('[type="submit"]')
    botaoCadastrar.disabled = true

    try {
        const novoProduto = await requisicaoAPI('/api/produtos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(produto)
        })

        formularioProdutos.reset()
        await carregarProdutos()
        mostrarMensagem(`Produto "${novoProduto.nome}" cadastrado com sucesso!`)
    } catch (erro) {
        console.error(erro)
        mostrarMensagem(erro.message, 'erro')
    } finally {
        botaoCadastrar.disabled = false
    }
})

async function salvarEdicao(produtoAtual, produto) {
    const erroValidacao = validarProduto(produto)
    if (erroValidacao) {
        mostrarMensagem(erroValidacao, 'erro')
        return
    }

    try {
        const atualizado = await requisicaoAPI(`/api/produtos/${produtoAtual.id_produto}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(produto)
        })

        itemEmEdicao = null
        await carregarProdutos()
        mostrarMensagem(`Produto "${atualizado.nome}" atualizado com sucesso!`)
    } catch (erro) {
        console.error(erro)
        mostrarMensagem(erro.message, 'erro')
    }
}

async function excluirProduto(produto) {
    if (!confirm(`Deseja excluir o produto "${produto.nome || produto.descricao}"?`)) return

    try {
        await requisicaoAPI(`/api/produtos/${produto.id_produto}`, { method: 'DELETE' })
        if (String(itemEmEdicao) === String(produto.id_produto)) itemEmEdicao = null
        await carregarProdutos()
        mostrarMensagem('Produto excluído com sucesso!')
    } catch (erro) {
        console.error(erro)
        mostrarMensagem(erro.message, 'erro')
    }
}

carregarProdutos()
