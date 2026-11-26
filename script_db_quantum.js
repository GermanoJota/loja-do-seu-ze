
require('dotenv').config()


// ==========================================
// 1. CONFIGURAÇÃO DO BANCO DE DADOS
// ==========================================

// DATABASE_URL contém o endereço de conexão do Neon.
// Essa informação fica no arquivo .env local
// ou nas variáveis de ambiente da Vercel.

const DATABASE_URL = process.env.DATABASE_URL


// ==========================================
// 2. FUNÇÃO PARA EXECUTAR CONSULTAS SQL
// ==========================================

// Recebe dois parâmetros:
//
// querySQL: comando SQL que será executado.
//
// parametros: valores que serão utilizados no comando.

async function executarQueryNeon(querySQL, parametros = []) {

    try {

        // Primeiro verificamos se existe uma conexão configurada.

        if (!DATABASE_URL) {

            throw new Error('DATABASE_URL não configurada')

        }


        // Descobrimos o endereço do banco utilizando a URL.

        const enderecoBanco = new URL(DATABASE_URL)

        const host = enderecoBanco.host


        // Endereço HTTP utilizado pelo Neon para receber comandos SQL.

        const enderecoAPI = `https://${host}/sql`


        // ==================================
        // 3. ENVIAR CONSULTA PARA O NEON
        // ==================================

        const resposta = await fetch(enderecoAPI, {

            method: 'POST',

            headers: {

                // Informa qual banco deve receber a consulta.

                'Neon-Connection-String': DATABASE_URL,

                'Content-Type': 'application/json'

            },

            // Envia o SQL e seus parâmetros.

            body: JSON.stringify({

                query: querySQL,

                params: parametros

            })

        })


        // ==================================
        // 4. VERIFICAR A RESPOSTA DO BANCO
        // ==================================

        if (!resposta.ok) {

            const mensagemErro = await resposta.text()

            throw new Error(
                `Erro HTTP ${resposta.status}: ${mensagemErro}`
            )

        }


        // Transforma a resposta do Neon em um objeto JavaScript.

        const resultado = await resposta.json()


        // Devolve as linhas encontradas ou modificadas.

        return resultado.rows


    } catch (erro) {

        // Exibe o erro completo no terminal ou nos logs da Vercel.

        console.error('Erro ao executar consulta no Neon:', erro)

        // null indica que a consulta não foi executada corretamente.

        return null

    }

}


// ==========================================
// 5. EXPORTAR A FUNÇÃO
// ==========================================

// Permite que o server.js utilize executarQueryNeon.

module.exports = {
    executarQueryNeon
}
