
const fs = require('fs')
const path = require('path')

const { executarQueryNeon } = require('./script_db_quantum')

// Arquivos estáticos do site
const arquivos = {
    '/': {
        arquivo: 'index.html',
        tipo: 'text/html; charset=utf-8'
    },
    '/index.html': {
        arquivo: 'index.html',
        tipo: 'text/html; charset=utf-8'
    },
    '/app.js': {
        arquivo: 'app.js',
        tipo: 'text/javascript; charset=utf-8'
    },
    '/style.css': {
        arquivo: 'style.css',
        tipo: 'text/css; charset=utf-8'
    }
}

// Envia respostas em JSON
function responderJSON(res, status, dados) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8'
    })

    res.end(JSON.stringify(dados))
}

// Lê o corpo da requisição
function lerCorpo(req) {

    // Aproveita o corpo já processado, caso a Vercel o disponibilize
    if (req.body !== undefined) {
        try {
            if (typeof req.body === 'string') {
                return Promise.resolve(
                    JSON.parse(req.body || '{}')
                )
            }

            if (typeof req.body === 'object' && req.body !== null) {
                return Promise.resolve(req.body)
            }
        } catch (erro) {
            return Promise.reject(erro)
        }
    }

    // Lê o corpo diretamente do fluxo da requisição
    return new Promise((resolve, reject) => {

        let corpo = ''

        req.on('data', pedaco => {
            corpo += pedaco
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

// Handler da Vercel
module.exports = async (req, res) => {

    try {

        const pathname = new URL(
            req.url,
            'http://localhost'
        ).pathname

        // =====================================
        // GET /api/categorias
        // Listar categorias
        // =====================================

        if (
            pathname === '/api/categorias' &&
            req.method === 'GET'
        ) {

            const linhas = await executarQueryNeon(
                'SELECT * FROM categoria ORDER BY id_categoria'
            )

            if (linhas === null) {
                return responderJSON(res, 500, {
                    erro: 'Falha ao consultar o banco'
                })
            }

            return responderJSON(res, 200, linhas)
        }

        // =====================================
        // POST /api/categorias
        // Cadastrar categoria
        // =====================================

        if (
            pathname === '/api/categorias' &&
            req.method === 'POST'
        ) {

            let corpo

            try {
                corpo = await lerCorpo(req)
            } catch {
                return responderJSON(res, 400, {
                    erro: 'JSON inválido'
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

            const linhas = await executarQueryNeon(
                'INSERT INTO categoria (descricao) VALUES ($1) RETURNING *',
                [descricao]
            )

            if (linhas === null) {
                return responderJSON(res, 500, {
                    erro: 'Falha ao inserir no banco'
                })
            }

            return responderJSON(res, 201, linhas[0])
        }

        // Identifica rotas que possuem ID
        // Exemplo: /api/categorias/1

        const rotaCategoria = pathname.match(
            /^\/api\/categorias\/([^/]+)$/
        )

        if (rotaCategoria) {

            const id = Number(rotaCategoria[1])

            // Valida o ID recebido
            if (!Number.isInteger(id) || id <= 0) {
                return responderJSON(res, 400, {
                    erro: 'ID inválido'
                })
            }

            // =====================================
            // PUT /api/categorias/:id
            // Editar categoria
            // =====================================

            if (req.method === 'PUT') {

                let corpo

                try {
                    corpo = await lerCorpo(req)
                } catch {
                    return responderJSON(res, 400, {
                        erro: 'JSON inválido'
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

                const linhas = await executarQueryNeon(
                    'UPDATE categoria SET descricao = $1 WHERE id_categoria = $2 RETURNING *',
                    [descricao, id]
                )

                if (linhas === null) {
                    return responderJSON(res, 500, {
                        erro: 'Falha ao atualizar no banco'
                    })
                }

                if (linhas.length === 0) {
                    return responderJSON(res, 404, {
                        erro: 'Categoria não encontrada'
                    })
                }

                return responderJSON(res, 200, linhas[0])
            }

            // =====================================
            // DELETE /api/categorias/:id
            // Excluir categoria
            // =====================================

            if (req.method === 'DELETE') {

                const linhas = await executarQueryNeon(
                    'DELETE FROM categoria WHERE id_categoria = $1 RETURNING *',
                    [id]
                )

                if (linhas === null) {
                    return responderJSON(res, 500, {
                        erro: 'Falha ao excluir do banco'
                    })
                }

                if (linhas.length === 0) {
                    return responderJSON(res, 404, {
                        erro: 'Categoria não encontrada'
                    })
                }

                return responderJSON(res, 200, {
                    mensagem: 'Categoria excluída com sucesso',
                    categoria: linhas[0]
                })
            }

            return responderJSON(res, 405, {
                erro: 'Método não permitido'
            })
        }

        // =====================================
        // Arquivos estáticos
        // HTML, CSS e JavaScript
        // =====================================

        if (req.method === 'GET') {

            const rota = arquivos[pathname]

            if (rota) {

                const caminhoArquivo = path.join(
                    __dirname,
                    rota.arquivo
                )

                if (fs.existsSync(caminhoArquivo)) {

                    const conteudo = fs.readFileSync(caminhoArquivo)

                    res.writeHead(200, {
                        'Content-Type': rota.tipo
                    })

                    return res.end(conteudo)
                }
            }
        }

        // =====================================
        // Rota não encontrada
        // =====================================

        res.writeHead(404, {
            'Content-Type': 'text/plain; charset=utf-8'
        })

        res.end('Página não encontrada')

    } catch (erro) {

        console.error('Erro no servidor:', erro)

        if (!res.headersSent) {
            res.writeHead(500, {
                'Content-Type': 'application/json; charset=utf-8'
            })
        }

        res.end(JSON.stringify({
            erro: 'Erro interno do servidor'
        }))
    }
}
