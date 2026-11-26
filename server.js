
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
