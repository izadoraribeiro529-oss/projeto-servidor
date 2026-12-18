
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    const caminho = path.join(__dirname, arquivo);

    const conteudo = fs.readFileSync(caminho);

    resposta.writeHead(status, {
        "Content-Type": tipo
    });

    resposta.end(conteudo);
}

function carregarEstudantes() {
    const texto = fs.readFileSync(
        path.join(__dirname, "dados", "estudantes.json"),
        "utf-8"
    );

    return JSON.parse(texto);
}

function autenticar(matricula, senha) {
    const estudantes = carregarEstudantes();

    for (let i = 0; i < estudantes.length; i++) {
        const estudante = estudantes[i];

        if (
            estudante.matricula === matricula &&
            estudante.senha === senha
        ) {
            return estudante;
        }
    }

    return null;
}

function escaparHTML(valor) {
    return String(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function gerarPortal(estudante) {
    let linhas = "";

    let totalSeries = 0;
    let totalRepeticoes = 0;

    const exercicios = estudante.exercicio || [];

    for (let i = 0; i < exercicios.length; i++) {

        const item = exercicios[i];

        const series = Number(item.series) || 0;
        const repeticoes = Number(item.repeticoes) || 0;

        totalSeries += series;
        totalRepeticoes += repeticoes;

        linhas += `
            <tr>
                <td>${escaparHTML(item.exercicio)}</td>
                <td>${series}</td>
                <td>${repeticoes}</td>
            </tr>
        `;
    }

    const htmlOriginal = fs.readFileSync(
        path.join(__dirname, "paginas", "portal.html"),
        "utf-8"
    );

    let html = htmlOriginal;

    html = html.replaceAll(
        "{{NOME}}",
        escaparHTML(estudante.nome)
    );

    html = html.replaceAll(
        "{{FOCO}}",
        escaparHTML(estudante.foco)
    );

    html = html.replaceAll(
        "{{MATRICULA}}",
        escaparHTML(estudante.matricula)
    );

    html = html.replaceAll(
        "{{TREINO}}",
        escaparHTML(estudante.treino)
    );

    html = html.replaceAll(
        "{{TOTAL}}",
        String(exercicios.length)
    );

    html = html.replaceAll(
        "{{SERIES}}",
        String(totalSeries)
    );

    html = html.replaceAll(
        "{{REPETICOES}}",
        String(totalRepeticoes)
    );

    html = html.replaceAll(
        "{{EXERCICIO}}",
        linhas
    );

    return html;
}

function processarLogin(requisicao, resposta) {
    let dados = "";

    requisicao.setEncoding("utf8");

    requisicao.on("data", function (parte) {
        dados += parte;
    });

    requisicao.on("end", function () {
        try {
            const formulario = new URLSearchParams(dados);

            const matricula = formulario.get("matricula");
            const senha = formulario.get("senha");

            const estudante = autenticar(matricula, senha);

            resposta.setHeader("Cache-Control", "no-store");

            if (estudante === null) {

                console.log("Acesso negado");

                enviarArquivo(
                    resposta,
                    "paginas/erro.html",
                    "text/html; charset=utf-8",
                    401
                );

            } else {

                console.log(
                    "Acesso autorizado: " + estudante.matricula
                );

                const html = gerarPortal(estudante);

                resposta.writeHead(200, {
                    "Content-Type": "text/html; charset=utf-8"
                });

                resposta.end(html);
            }

        } catch (erro) {

            console.error("Erro no servidor:", erro);

            if (!resposta.headersSent) {
                resposta.writeHead(500, {
                    "Content-Type": "text/plain; charset=utf-8"
                });
            }

            resposta.end("Erro interno do servidor");
        }
    });
}

const servidor = http.createServer(function (requisicao, resposta) {

    if (requisicao.method === "GET") {

        try {

            if (
                requisicao.url === "/" ||
                requisicao.url === "/index.html"
            ) {
                enviarArquivo(
                    resposta,
                    "index.html",
                    "text/html; charset=utf-8"
                );
                return;
            }

            if (requisicao.url === "/estilo.css") {
                enviarArquivo(
                    resposta,
                    "estilo.css",
                    "text/css; charset=utf-8"
                );
                return;
            }

            if (requisicao.url === "/app.js") {
                enviarArquivo(
                    resposta,
                    "app.js",
                    "text/javascript; charset=utf-8"
                );
                return;
            }

        } catch (erro) {

            console.error(erro);

            resposta.writeHead(500, {
                "Content-Type": "text/plain; charset=utf-8"
            });

            resposta.end("Erro ao carregar arquivo");
            return;
        }
    }

    else if (
        requisicao.method === "POST" &&
        requisicao.url === "/login"
    ) {
        processarLogin(requisicao, resposta);
        return;
    }

    resposta.writeHead(404, {
        "Content-Type": "text/plain; charset=utf-8"
    });

    resposta.end("Página não encontrada");
});

servidor.listen(3000, "127.0.0.1", function () {
    console.log("Servidor iniciado em http://localhost:3000");
});
