
const fs = require('fs')
const path = require('path')

const { executarQueryNeon } = require('./script_db_quantum')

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

function responderJSON(res, status, dados) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8'
    })

    res.end(JSON.stringify(dados))
}

function lerCorpo(req) {
    return new Promise((resolve, reject) => {
        let corpo = ''

        req.on('data', pedaco => corpo += pedaco)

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

        // GET - Listar categorias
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

        // POST - Cadastrar categoria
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

            const descricao = (corpo.descricao || '').trim()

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

        
    // PUT /api/categorias/:id -> atualiza uma categoria
    if (urlLimpa.startsWith('/api/categorias/') && req.method === 'PUT') {
        const id = urlLimpa.split('/')[3]

        let corpo
        try { corpo = await lerCorpo(req) }
        catch { return responderJSON(res, 400, { erro: 'JSON inválido' }) }

        const descricao = (corpo.descricao || '').trim()
        if (!descricao) {
            return responderJSON(res, 400, { erro: 'Informe a descrição' })
        }

        const linhas = await executarQueryNeon(
            'UPDATE categoria SET descricao = $1 WHERE id_categoria = $2 RETURNING *',
            [descricao, id]
        )

        if (linhas === null) {
            return responderJSON(res, 500, { erro: 'Falha ao atualizar no banco' })
        }

        if (linhas.length === 0) {
            return responderJSON(res, 404, { erro: 'Categoria não encontrada' })
        }

        return responderJSON(res, 200, linhas[0])
    }

    // DELETE /api/categorias/:id -> exclui uma categoria
    if (urlLimpa.startsWith('/api/categorias/') && req.method === 'DELETE') {
        const id = urlLimpa.split('/')[3]

        const linhas = await executarQueryNeon(
            'DELETE FROM categoria WHERE id_categoria = $1 RETURNING *',
            [id]
        )

        if (linhas === null) {
            return responderJSON(res, 500, { erro: 'Falha ao excluir do banco' })
        }

        if (linhas.length === 0) {
            return responderJSON(res, 404, { erro: 'Categoria não encontrada' })
        }

        return responderJSON(res, 200, { mensagem: 'Categoria excluída com sucesso' })
    }

        
        // Arquivos estáticos
        const rota = arquivos[pathname]

        if (req.method === 'GET' && rota) {
            const conteudo = fs.readFileSync(
                path.join(__dirname, rota.arquivo)
            )

            res.writeHead(200, {
                'Content-Type': rota.tipo
            })

            return res.end(conteudo)
        }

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
