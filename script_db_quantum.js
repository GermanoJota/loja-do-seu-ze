
require('dotenv').config({ quiet: true })

const DATABASE_URL = process.env.DATABASE_URL

async function executarQueryNeon(querySQL, parametros = []) {

    try {

        // Verifica se a variável existe
        if (!DATABASE_URL) {
            throw new Error('DATABASE_URL não configurada')
        }

        // Obtém o endereço do Neon
        const host = new URL(DATABASE_URL).host

        const neonHttpEndPoint = `https://${host}/sql`

        // Envia a consulta ao banco
        const resposta = await fetch(neonHttpEndPoint, {

            method: 'POST',

            headers: {
                'Neon-Connection-String': DATABASE_URL,
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                query: querySQL,
                params: parametros
            })

        })

        // Verifica erros na resposta
        if (!resposta.ok) {

            const erroTexto = await resposta.text()

            throw new Error(
                `Erro HTTP ${resposta.status}: ${erroTexto}`
            )
        }

        const dados = await resposta.json()

        return dados.rows

    } catch (error) {

        console.error(
            'Falha ao comunicar com o Neon:',
            error
        )

        return null
    }
}

// Exporta a função para o servidor
module.exports = {
    executarQueryNeon
}
