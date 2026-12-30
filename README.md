# Finanças

Controle de finanças pessoais que funciona no navegador e como app no celular e no computador, inclusive sem internet.

- **App:** este repositório, publicado pelo GitHub Pages. Não contém nenhum dado financeiro.
- **Dados:** ficam em um repositório privado à parte, `financas-dados`, que só abre com a chave de acesso cadastrada em cada aparelho.

## Usar em um aparelho novo

1. Em um aparelho já conectado, abra **Conta** e toque em **Conectar outro aparelho**. Leia o código com a câmera do aparelho novo.
2. Sem outro aparelho por perto: abra o site, toque em **Criar chave no GitHub**, marque só o repositório `financas-dados`, gere a chave e cole no app.
3. Para instalar: **Instalar app** no topo da página (Chrome e Edge). No iPhone, Safari › Compartilhar › Adicionar à Tela de Início.

Perdeu um aparelho? Apague a chave dele em GitHub › Settings › Developer settings › Fine-grained tokens.

## Como funciona

| Arquivo | O que faz |
| --- | --- |
| `index.html`, `app.js` | Telas e contas |
| `sync.js` | Grava no aparelho e sincroniza com o repositório privado |
| `sw.js`, `manifest.webmanifest` | Instalação e uso sem internet |
| `qr.js` | Gerador de QR Code (Kazuhiko Arase, licença MIT) |
| `fontes/` | Inter e Inter Tight (licença SIL OFL) |

O que muda é salvo no aparelho na hora e enviado em cerca de 2 segundos. Outros aparelhos abertos conferem novidades a cada 10 segundos. Quando dois aparelhos mudam o mesmo mês, as alterações são juntadas item por item.

Sem etapa de build: basta editar os arquivos. Ao criar um arquivo novo, inclua-o na lista de `sw.js`.
