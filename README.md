# As Minas de Eldor

Simulador de sociedade, construção e economia em pixel art. Não há combate. São dois modos, cada um com seu próprio save:

- **A Cidade:** você desce do ônibus sem dinheiro, casa ou emprego. Faz bicos, trabalha, aluga uma cama, compra terreno, ergue a casa parede por parede e abre lojas e fábricas. A cidade tem bairros, classes sociais e empresas que vivem e falem com ou sem você.
- **A Fogueira:** doze pessoas em volta do fogo. A comunidade evolui da Era Primitiva à Moderna, e você é uma delas.

HTML, CSS e JavaScript puros: sem etapa de build e sem dependências para jogar.

## Como rodar

```
python3 -m http.server 4173
```

No Windows, basta dar dois cliques em `Jogar.bat` (precisa do Python). Ele abre o jogo no navegador padrão, em `http://localhost:4180`.

Com o comando acima, abra `http://localhost:4173`. O jogo salva sozinho no navegador.

## Controles

| Tecla | Controle (Xbox) | Ação |
| --- | --- | --- |
| W A S D ou setas | analógico esquerdo | andar |
| roda do mouse | analógico direito move a câmera | aproximar |
| Espaço, E ou clique | A | agir, conversar, usar |
| Shift | RT | correr |
| R | X | comer |
| I | Y | mochila |
| 1, 2, 3 e P | LB e RB | velocidade do tempo e pausa |
| C, K, F | menus | fabricar, mercado, finanças |
| J, L, V | menus | empregos, imóveis, empresas (Cidade) |
| B, T, O, G, M, H | menus | construir, descobertas, população, sociedade, mapa, personagem |
| Esc | B volta, Start abre o menu | voltar e pausar |

O jogo percebe sozinho qual aparelho está em uso e troca as dicas na tela.

**Dois jogadores:** no menu de pausa, escolha "Jogar em 2". A tela se divide. Com dois controles, cada um fica com o seu; com um só, ele é do jogador 2 e o jogador 1 usa teclado e mouse. Dinheiro, mochila, casa, empresas e metas são separados, no mesmo mundo. O tempo só acelera no sono ou no trabalho quando os dois estão ocupados.

No celular há direcional e botões na tela.

## Como a Fogueira funciona

- **Pessoas:** cada morador tem idade, temperamento, ofícios, fome, cansaço, dinheiro, mochila, amizades e família. Escolhe trabalho pelo que rende mais, compra, vende, casa, tem filhos, envelhece e morre. O jogador é uma pessoa igual às outras, com as mesmas regras de produção e preço.
- **Preços:** dependem do estoque, da procura e da quantidade de dinheiro. O mercado tem caixa e estoque limitados. Emitir moeda sem produzir gera inflação.
- **Empresas:** pagam salários e insumos com o próprio caixa. O capital que você investe fica no negócio, e o que passar dele vira lucro no fim do dia.
- **Eras:** cada uma exige população, descobertas e construções. Ela muda casas, roupas, estradas, impostos, moeda e ofícios.
- **Tempo:** 1 dia dura 2 minutos em velocidade normal, e um ano tem 8 dias.

## Como a Cidade funciona

- **Começo:** bicos e entregas na Prefeitura pagam a primeira refeição. O emprego paga às 20h30. Três faltas sem folga e você é demitido.
- **Imóveis:** dá para alugar cama, alugar ponto, comprar pronto, contratar uma obra ou construir à mão. Um cômodo fechado com porta vira cômodo de verdade, com teto; cada móvel tem uso, e o conforto conta no descanso.
- **Lojas:** dependem de mercadoria, prateleira, preço, atendente e turno. O morador compara preço, distância e qualidade antes de entrar.
- **Fábricas:** cada máquina tem receita, consumo de luz, desgaste e vaga de operário. Produzem sem você se houver equipe e insumo. Uma mesa de escritório abre a vaga de gerente.
- **Falência:** seis dias sem honrar as contas encerram a empresa. Nove parcelas atrasadas e o banco toma um imóvel.
- **Classes:** oito faixas, de Miseráveis a Grandes empresários, recalculadas por patrimônio e renda. Moradores sobem, descem, reformam a casa, trocam de emprego e abrem empresas sozinhos.
- **Tempo:** 1 dia dura cerca de 22 minutos em velocidade normal.

## Organização

| Pasta | Papel |
| --- | --- |
| `src/data` | Somente dados: itens, receitas, profissões, construções, descobertas, eras |
| `src/sim` | A sociedade, sem tela: mercado, trabalho, pessoas, governo, crescimento, comércio |
| `src/city` | A Cidade, sem tela: moradias, empregos, lojas, indústria, classes, contas e metas |
| `src/world` | Terreno, recursos, colisão e caminhos |
| `src/play` | O que cada jogador pode fazer (`Actions`, `CityActions`), assento de cada jogador (`Seat`) e modo de construção (`Builder`) |
| `src/rendering` | Desenho do mundo, das pessoas, dos prédios e dos ícones |
| `src/ui` | Moldura da interface, painéis (`panels/`), gráficos e comandos |
| `src/core` | Entrada, som, salvamento e utilidades |

Para expandir, comece por `src/data`: um item, receita ou descoberta novo passa a valer para moradores, mercado e painéis. Item novo também precisa de um ícone em `src/rendering/ItemIcons.js`, e construção nova, de uma aparência em `src/rendering/Buildings.js`.

## Testes

`npm install && npm test` roda o Playwright: movimento, painéis, robô jogador, salvamento, empresas e economia nos dois modos, e tela dividida. `tests/honest.js` joga um mês na Cidade sem trapaças e devolve a curva de dinheiro e saúde. `tests/sim.html` permite simular várias sementes em paralelo pelo console, com `sim.start([1, 2, 3], 300)`.

## Limites atuais

- A população vai até 96 habitantes.
- As comunidades vizinhas existem no mapa e no comércio, mas não podem ser visitadas.
- Há um save por modo, guardado no navegador usado.
- Dois jogadores só na mesma tela; não há jogo pela internet.
- Na Cidade, eletrônicos e mecânica são ramos difíceis: vendem pouco e falem com frequência.
