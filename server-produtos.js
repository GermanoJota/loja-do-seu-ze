// Mantém o antigo ponto de entrada de produtos apontando para o servidor único.
const gerenciarRequisicao = require('./server')

module.exports = gerenciarRequisicao

if (require.main === module) {
    const http = require('http')
    const porta = process.env.PORT || 3000
    const servidor = http.createServer(gerenciarRequisicao)

    servidor.listen(porta, () => {
        console.log(`Servidor iniciado em http://localhost:${porta}`)
    })
}
