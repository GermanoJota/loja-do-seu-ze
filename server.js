
const fs = require('fs')
const path = require('path')

const { executarQueryNeon } = require('./script_db_quantum')


// ==========================================
// 1. CONFIGURAÇÃO DOS ARQUIVOS DO SITE
// ==========================================

// Relaciona cada endereço ao seu arquivo.
// Exemplo: quando alguém acessar "/", envia index.html.

const arquivos = {

    '/': {
        nome: 'index.html',
        tipo: 'text/html'
    },
    '/produtos.html': {
        nome: 'produtos.html',
        tipo: 'text/html'
    },

    '/app.js': {
        nome: 'app.js',
        tipo: 'text/javascript'
    },
    '/app-produtos.js': {
        nome: 'app-produtos.js',
        tipo: 'text/javascript'
    },

    '/style.css': {
        nome: 'style.css',
        tipo: 'text/css'
    }
}



// ==========================================
// 2. FUNÇÃO PARA ENVIAR RESPOSTAS JSON
// ==========================================

// Todas as respostas da API serão enviadas em JSON.
// O primeiro parâmetro indica o código HTTP.

function responderJSON(res, status, dados) {

    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8'
    })

    res.end(JSON.stringify(dados))
}


// ==========================================
// 3. FUNÇÃO PARA LER OS DADOS ENVIADOS
// ==========================================

// Quando o navegador envia um POST ou PUT,
// precisamos ler os dados do corpo da requisição.

async function lerCorpo(req) {

    // A Vercel pode já ter interpretado o JSON.
    if (req.body !== undefined && req.body !== null) {

        if (Buffer.isBuffer(req.body)) {
            return JSON.parse(req.body.toString() || '{}')
        }

        if (typeof req.body === 'string') {
            return JSON.parse(req.body || '{}')
        }

        if (typeof req.body === 'object') {
            return req.body
        }
    }

    // Caso os dados ainda não tenham sido interpretados,
    // vamos ler o conteúdo da requisição manualmente.

    return new Promise((resolve, reject) => {

        let corpo = ''

        req.on('data', (parte) => {
            corpo += parte
        })

        req.on('end', () => {

            try {
                resolve(JSON.parse(corpo || '{}'))
            } catch (erro) {
                reject(erro)
            }

        })

        req.on('error', reject)

    })
}

function validarDadosProduto(corpo) {
    const nome = typeof corpo.nome === 'string' ? corpo.nome.trim() : ''
    const descricao = typeof corpo.descricao === 'string' ? corpo.descricao.trim() : ''
    const precoTexto = typeof corpo.preco === 'number' || typeof corpo.preco === 'string'
        ? String(corpo.preco).trim().replace(',', '.')
        : ''
    const validadeInformada = typeof corpo.validade === 'string' ? corpo.validade.trim() : ''
    const validade = validadeInformada || null
    const preco = Number(precoTexto)

    if (!nome || !descricao || !precoTexto) {
        return { erro: 'Informe nome, descrição e preço do produto' }
    }

    if (nome.length > 30 || descricao.length > 200) {
        return { erro: 'O nome aceita até 30 caracteres e a descrição até 200' }
    }

    if (!/^\d+(\.\d{1,2})?$/.test(precoTexto) || !Number.isFinite(preco) || preco < 0 || preco > 9999.99) {
        return { erro: 'Informe um preço entre 0,00 e 9.999,99 com no máximo duas casas decimais' }
    }

    if (validade) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(validade)) {
            return { erro: 'Informe uma data de validade válida' }
        }

        const dataValidade = new Date(`${validade}T00:00:00Z`)
        if (Number.isNaN(dataValidade.getTime()) || dataValidade.toISOString().slice(0, 10) !== validade) {
            return { erro: 'Informe uma data de validade válida' }
        }
    }

    return {
        valores: [nome, descricao, preco.toFixed(2), validade]
    }
}


// ==========================================
// 4. FUNÇÃO PRINCIPAL DO SERVIDOR
// ==========================================

async function gerenciarRequisicao(req, res) {

    try {

        // Pega somente o caminho da URL.
        // Exemplo: /api/categorias/5

        const url = new URL(req.url, 'http://localhost')

        const caminho = url.pathname

        const metodo = req.method


        console.log('Método:', metodo)
        console.log('Caminho:', caminho)


        // CRUD de produtos
        if (caminho === '/api/produtos' && metodo === 'GET') {
            const produtos = await executarQueryNeon(
                'SELECT * FROM produto ORDER BY id_produto'
            )

            if (produtos === null) {
                return responderJSON(res, 500, { erro: 'Erro ao consultar os produtos' })
            }

            return responderJSON(res, 200, produtos)
        }

        if (caminho === '/api/produtos' && metodo === 'POST') {
            let corpo

            try {
                corpo = await lerCorpo(req)
            } catch {
                return responderJSON(res, 400, { erro: 'Dados enviados inválidos' })
            }

            const dadosProduto = validarDadosProduto(corpo)
            if (dadosProduto.erro) {
                return responderJSON(res, 400, { erro: dadosProduto.erro })
            }

            const resultado = await executarQueryNeon(
                'INSERT INTO produto (nome, descricao, preco, validade) VALUES ($1, $2, $3, $4) RETURNING *',
                dadosProduto.valores
            )

            if (resultado === null) {
                return responderJSON(res, 500, { erro: 'Erro ao cadastrar produto' })
            }

            return responderJSON(res, 201, resultado[0])
        }

        const rotaProdutoComId = caminho.match(/^\/api\/produtos\/([^/]+)$/)

        if (rotaProdutoComId) {
            const id = Number(rotaProdutoComId[1])

            if (!Number.isSafeInteger(id) || id <= 0) {
                return responderJSON(res, 400, { erro: 'ID inválido' })
            }

            if (metodo === 'PUT') {
                let corpo

                try {
                    corpo = await lerCorpo(req)
                } catch {
                    return responderJSON(res, 400, { erro: 'Dados enviados inválidos' })
                }

                const dadosProduto = validarDadosProduto(corpo)
                if (dadosProduto.erro) {
                    return responderJSON(res, 400, { erro: dadosProduto.erro })
                }

                const resultado = await executarQueryNeon(
                    'UPDATE produto SET nome = $1, descricao = $2, preco = $3, validade = $4 WHERE id_produto = $5 RETURNING *',
                    [...dadosProduto.valores, id]
                )

                if (resultado === null) {
                    return responderJSON(res, 500, { erro: 'Erro ao editar produto' })
                }

                if (resultado.length === 0) {
                    return responderJSON(res, 404, { erro: 'Produto não encontrado' })
                }

                return responderJSON(res, 200, resultado[0])
            }

            if (metodo === 'DELETE') {
                const resultado = await executarQueryNeon(
                    'DELETE FROM produto WHERE id_produto = $1 RETURNING *',
                    [id]
                )

                if (resultado === null) {
                    return responderJSON(res, 500, { erro: 'Erro ao excluir produto' })
                }

                if (resultado.length === 0) {
                    return responderJSON(res, 404, { erro: 'Produto não encontrado' })
                }

                return responderJSON(res, 200, { mensagem: 'Produto excluído com sucesso' })
            }

            return responderJSON(res, 405, { erro: 'Método não permitido' })
        }

        // ==================================
        // GET - LISTAR CATEGORIAS
        // ==================================

        if (caminho === '/api/categorias' && metodo === 'GET') {

            // Busca todas as categorias no banco.

            const categorias = await executarQueryNeon(
                'SELECT * FROM categoria ORDER BY id_categoria'
            )

            // Verifica se aconteceu algum erro.

            if (categorias === null) {

                return responderJSON(res, 500, {
                    erro: 'Erro ao consultar as categorias'
                })

            }

            // Devolve as categorias para o navegador.

            return responderJSON(res, 200, categorias)

        }


        // ==================================
        // POST - CADASTRAR CATEGORIA
        // ==================================

        if (caminho === '/api/categorias' && metodo === 'POST') {

            let corpo

            // Tenta receber os dados enviados pelo navegador.

            try {
                corpo = await lerCorpo(req)
            } catch {
                return responderJSON(res, 400, {
                    erro: 'Dados enviados inválidos'
                })
            }

            // Pega a descrição enviada pelo usuário.

            const descricao = typeof corpo.descricao === 'string'
                ? corpo.descricao.trim()
                : ''

            // Impede o cadastro de uma descrição vazia.

            if (!descricao) {

                return responderJSON(res, 400, {
                    erro: 'Informe a descrição da categoria'
                })

            }

            // Insere a categoria no banco de dados.

            const resultado = await executarQueryNeon(
                'INSERT INTO categoria (descricao) VALUES ($1) RETURNING *',
                [descricao]
            )

            if (resultado === null) {

                return responderJSON(res, 500, {
                    erro: 'Erro ao cadastrar categoria'
                })

            }

            // 201 significa que um registro foi criado.

            return responderJSON(res, 201, resultado[0])

        }


        // ==================================
        // IDENTIFICAR ROTAS COM ID
        // ==================================

        // Exemplo:
        // /api/categorias/5
        //
        // O número 5 representa o ID da categoria.

        const rotaComId = caminho.match(
            /^\/api\/categorias\/([^/]+)$/
        )

        if (rotaComId) {

            const id = Number(rotaComId[1])

            // Verifica se o ID é um número inteiro positivo.

            if (!Number.isSafeInteger(id) || id <= 0) {

                return responderJSON(res, 400, {
                    erro: 'ID inválido'
                })

            }


            // ==================================
            // PUT - EDITAR CATEGORIA
            // ==================================

            if (metodo === 'PUT') {

                let corpo

                try {
                    corpo = await lerCorpo(req)
                } catch {
                    return responderJSON(res, 400, {
                        erro: 'Dados enviados inválidos'
                    })
                }

                const descricao = typeof corpo.descricao === 'string'
                    ? corpo.descricao.trim()
                    : ''

                if (!descricao) {

                    return responderJSON(res, 400, {
                        erro: 'Informe a descrição'
                    })

                }

                // Atualiza a categoria que possui o ID informado.

                const resultado = await executarQueryNeon(
                    'UPDATE categoria SET descricao = $1 WHERE id_categoria = $2 RETURNING *',
                    [descricao, id]
                )

                if (resultado === null) {

                    return responderJSON(res, 500, {
                        erro: 'Erro ao editar categoria'
                    })

                }

                // Se não encontrou nenhuma categoria com esse ID.

                if (resultado.length === 0) {

                    return responderJSON(res, 404, {
                        erro: 'Categoria não encontrada'
                    })

                }

                return responderJSON(res, 200, resultado[0])

            }


            // ==================================
            // DELETE - EXCLUIR CATEGORIA
            // ==================================

            if (metodo === 'DELETE') {

                // Remove a categoria pelo ID.

                const resultado = await executarQueryNeon(
                    'DELETE FROM categoria WHERE id_categoria = $1 RETURNING *',
                    [id]
                )

                if (resultado === null) {

                    return responderJSON(res, 500, {
                        erro: 'Erro ao excluir categoria'
                    })

                }

                if (resultado.length === 0) {

                    return responderJSON(res, 404, {
                        erro: 'Categoria não encontrada'
                    })

                }

                return responderJSON(res, 200, {
                    mensagem: 'Categoria excluída com sucesso'
                })

            }


            // A rota existe, mas o método não é permitido.

            return responderJSON(res, 405, {
                erro: 'Método não permitido'
            })

            

        }


        // ==================================
        // ROTA DA API NÃO ENCONTRADA
        // ==================================

        if (caminho.startsWith('/api/')) {

            return responderJSON(res, 404, {
                erro: 'Rota da API não encontrada'
            })

        }


        // ==================================
        // ENVIAR ARQUIVOS DO SITE
        // ==================================

        if (metodo === 'GET') {

            const arquivo = arquivos[caminho]

            if (arquivo) {

                // Monta o caminho completo do arquivo.

                const caminhoArquivo = path.join(
                    __dirname,
                    arquivo.nome
                )

                // Verifica se o arquivo realmente existe.

                if (!fs.existsSync(caminhoArquivo)) {

                    return responderJSON(res, 404, {
                        erro: 'Arquivo não encontrado'
                    })

                }

                // Lê o conteúdo do arquivo.

                const conteudo = fs.readFileSync(caminhoArquivo)

                // Envia o arquivo para o navegador.

                res.writeHead(200, {
                    'Content-Type': `${arquivo.tipo}; charset=utf-8`
                })

                return res.end(conteudo)

            }

        }


        // ==================================
        // ENDEREÇO NÃO ENCONTRADO
        // ==================================

        res.writeHead(404, {
            'Content-Type': 'text/plain; charset=utf-8'
        })

        return res.end('Página não encontrada')


    } catch (erro) {

        // Mostra o erro completo nos logs da Vercel.

        console.error('Erro no servidor:', erro)

        if (!res.headersSent) {

            return responderJSON(res, 500, {
                erro: 'Erro interno do servidor'
            })

        }

        return res.end()

    }

}


// ==========================================
// 5. EXPORTAR O SERVIDOR PARA A VERCEL
// ==========================================

module.exports = gerenciarRequisicao


// ==========================================
// 6. INICIAR SERVIDOR LOCALMENTE
// ==========================================

// Esse trecho só é executado quando usamos:
// npm start

if (require.main === module) {

    const http = require('http')

    const porta = process.env.PORT || 3000

    const servidor = http.createServer(gerenciarRequisicao)

    servidor.listen(porta, () => {

        console.log(`Servidor iniciado em http://localhost:${porta}`)

    })

}
