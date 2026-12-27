# As Minas de Eldor

Sobrevivência, descobertas e indústria em um mundo 3D, sem combate. Há um só começo: você acorda sozinho num mundo selvagem, sem dinheiro, casa ou ferramentas. O resto, do primeiro fogo à fábrica automática e ao povoado em volta dela, é descoberto e construído durante o jogo.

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
| arrastar o mouse | analógico direito | girar a câmera |
| Q | | câmera de volta às costas |
| Z | menu de pausa | câmera de trás ou de cima |
| roda do mouse | | aproximar |
| Espaço, E ou clique | A | agir, conversar, usar |
| Shift | RT | correr |
| R | X | comer |
| I | Y | mochila |
| 1, 2, 3 e P | LB e RB | velocidade do tempo e pausa |
| C, K, F | menus | fabricar, mercado, finanças |
| J, L, V | menus | ofícios, imóveis, empresas |
| B, T, O, G, M, H | menus | construir, descobertas, gente, povoado, mapa, personagem |
| Esc | B volta, Start abre o menu | voltar e pausar |

O jogo percebe sozinho qual aparelho está em uso e troca as dicas na tela.

**Dois jogadores:** no menu de pausa, escolha "Jogar em 2". A tela se divide. Com dois controles, cada um fica com o seu; com um só, ele é do jogador 2 e o jogador 1 usa teclado e mouse. Dinheiro, mochila, casa e empresas são separados, no mesmo mundo. O tempo só acelera no sono ou no trabalho quando os dois estão ocupados.

A câmera fica atrás de quem joga e "para a frente" é para onde ela olha. Ao construir, a vista passa sozinha para cima e depois volta.

**No celular** a tela tem controles próprios, em pé ou deitado: o polegar esquerdo anda (o direcional nasce onde você toca), o direito age, come e corre, arrastar o dedo no mundo gira a câmera e dois dedos aproximam. A barra de baixo abre as janelas mais usadas, e "Mais" traz todas as outras, a pausa, a troca de câmera e a tela cheia.

## Como funciona

- **Descobertas:** são 98, sem níveis nem eras. Cada uma nasce do que você viveu (colher, fabricar, construir, explorar), vira uma ideia e precisa ser testada com material de verdade. A tentativa pode falhar e gastar metade. Dinheiro não compra saber. O painel Descobertas reúne ideias, árvore, achados e diário.
- **Fabricação:** tudo se encadeia. Madeira vira tábua, tábua vira bancada, bancada faz ferramentas melhores, que alcançam materiais novos, que viram engrenagens, máquinas e eletrônica.
- **Exploração:** o mapa começa encoberto. Ruínas, minas e oficinas antigas têm várias etapas e pedem luz, ferramenta ou conhecimento. Algumas descobertas só existem lá.
- **Energia e automação:** rodas, cata-ventos e caldeiras movem eixos; usinas dão eletricidade. Esteiras ligam um lugar ao outro e centrais de comando tocam máquinas sem operador. Tudo gasta combustível e peças.
- **Equipe:** viajantes param no seu fogo. Quem fica precisa de cama e comida e, depois que existe moeda, de diária. Cada um recebe uma tarefa: coletar, fabricar, plantar, construir, transportar, cuidar do fogo, consertar ou administrar.
- **Economia:** no começo só há um mascate de vez em quando, com pouco dinheiro. Preços caem quando você vende demais. Salário, manutenção e insumo saem do seu bolso, e empresa sem caixa vai à falência.
- **Povoado:** depois da descoberta "Vida em aldeia", gente de fora chega, colhe a própria comida, ergue a própria casa, abre lojas, quebra e recomeça. Com população e dinheiro na caixa comum, o povo constrói praça, escola e mercado.
- **Tempo:** 1 dia dura 4 minutos em velocidade normal, e um ano tem 8 dias.

## Organização

| Pasta | Papel |
| --- | --- |
| `src/data` | Somente dados: itens, receitas, profissões, construções, descobertas, lugares |
| `src/sim` | A sociedade, sem tela: mercado, trabalho, pessoas, governo, crescimento, comércio |
| `src/city` | Vida de povoado, sem tela: moradias, empregos, lojas, indústria, classes e contas |
| `src/frontier` | O jogo em si: descobertas, exploração, fogo, energia, tarefas da equipe, colonos e comércio |
| `src/world` | Terreno, recursos, colisão e caminhos |
| `src/play` | O que cada jogador pode fazer (`Actions`, `CityActions`, `FrontierActions`), assento de cada jogador (`Seat`) e modo de construção (`Builder`) |
| `src/rendering` | Desenho do mundo, das pessoas, dos prédios e dos ícones |
| `src/render3d` | A cena em 3D: motor WebGL2 próprio, terreno, natureza, pessoas, prédios e móveis. Usa os mesmos dados e desenhos de `src/rendering`, que segue valendo sem placa de vídeo ou com `?2d` no endereço (`?3d` força o 3D) |
| `src/ui` | Moldura da interface, painéis (`panels/`), gráficos e comandos |
| `src/core` | Entrada, som, salvamento e utilidades |

Para expandir, comece por `src/data`: um item, receita ou descoberta novo passa a valer para moradores, mercado e painéis. Item novo também precisa de um ícone em `src/rendering/ItemIcons.js`, e construção nova, de uma aparência em `src/rendering/Buildings.js` e um modelo em `src/render3d/buildings.js`. Móvel sem modelo próprio ganha volume a partir do desenho plano.

## Testes

`npm install && npm test` roda o Playwright: começo, telas, sobrevivência, indústria, falência, povoado, salvamento e tela dividida. `tests/checks.js` reúne as conferências. `tests/pioneer.js` é um jogador automático que parte do zero, sem trapaças, e devolve as descobertas em que travou.

## Limites atuais

- A população vai até cerca de 90 habitantes.
- As comunidades vizinhas existem no mapa e no comércio, mas não podem ser visitadas.
- Há um save, guardado no navegador usado.
- Dois jogadores só na mesma tela; não há jogo pela internet.
- As lojas dos moradores abrem e quebram com frequência.
