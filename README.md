# As Minas de Eldor

Simulador de civilização em pixel art, com elementos de RPG. Você é uma das doze pessoas em volta de uma fogueira. Trabalha, negocia, constrói, forma família e pode enriquecer, empreender ou governar, enquanto a comunidade evolui da Era Primitiva à Moderna. Não há combate.

HTML, CSS e JavaScript puros: sem etapa de build e sem dependências para jogar.

## Como rodar

```
python3 -m http.server 4173
```

Abra `http://localhost:4173`. No Windows, use `py` no lugar de `python3`. O jogo salva sozinho no navegador.

## Controles

| Tecla | Ação |
| --- | --- |
| W A S D ou setas | andar |
| Espaço, E ou clique | coletar, conversar, usar |
| R | comer |
| 1, 2, 3 e P | velocidade do tempo e pausa |
| I, C, B, K | mochila, fabricar, construir, mercado |
| F, J, T, O, G, M, H | finanças, profissões, descobertas, população, sociedade, mapa, personagem |

No celular há direcional e botões na tela.

## Como o mundo funciona

- **Pessoas:** cada morador tem idade, temperamento, ofícios, fome, cansaço, dinheiro, mochila, amizades e família. Escolhe trabalho pelo que rende mais, compra, vende, casa, tem filhos, envelhece e morre. O jogador é uma pessoa igual às outras, com as mesmas regras de produção e preço.
- **Preços:** dependem do estoque, da procura e da quantidade de dinheiro. O mercado tem caixa e estoque limitados. Emitir moeda sem produzir gera inflação.
- **Empresas:** pagam salários e insumos com o próprio caixa. O capital que você investe fica no negócio, e o que passar dele vira lucro no fim do dia.
- **Eras:** cada uma exige população, descobertas e construções. Ela muda casas, roupas, estradas, impostos, moeda e ofícios.
- **Tempo:** 1 dia dura 2 minutos em velocidade normal, e um ano tem 8 dias.

## Organização

| Pasta | Papel |
| --- | --- |
| `src/data` | Somente dados: itens, receitas, profissões, construções, descobertas, eras |
| `src/sim` | A sociedade, sem tela: mercado, trabalho, pessoas, governo, crescimento, comércio |
| `src/world` | Terreno, recursos, colisão e caminhos |
| `src/play` | O que o jogador pode fazer, e as metas |
| `src/rendering` | Desenho do mundo, das pessoas, dos prédios e dos ícones |
| `src/ui` | Moldura da interface, painéis (`panels/`), gráficos e comandos |
| `src/core` | Entrada, som, salvamento e utilidades |

Para expandir, comece por `src/data`: um item, receita ou descoberta novo passa a valer para moradores, mercado e painéis. Item novo também precisa de um ícone em `src/rendering/ItemIcons.js`, e construção nova, de uma aparência em `src/rendering/Buildings.js`.

## Testes

`npm install && npm test` roda o Playwright: movimento, painéis, robô jogador, salvamento, empresas e economia. `tests/sim.html` permite simular várias sementes em paralelo pelo console, com `sim.start([1, 2, 3], 300)`.

## Limites atuais

- A população vai até 96 habitantes.
- As comunidades vizinhas existem no mapa e no comércio, mas não podem ser visitadas.
- O salvamento fica em um único espaço, no navegador usado.
