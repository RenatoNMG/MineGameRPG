# As Minas de Eldor

Sobrevivência, descobertas e indústria em um mundo 3D cheio de biomas e de povos que evoluem por conta própria, sem combate. Há um só começo: você acorda sozinho num mundo selvagem, sem dinheiro, casa ou ferramentas. O resto, do primeiro fogo à fábrica automática e ao povoado em volta dela, é descoberto e construído durante o jogo.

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
| U, Y | menus | outros povos, metas e feitos |
| Esc | B volta, Start abre o menu | voltar e pausar |

O jogo percebe sozinho qual aparelho está em uso e troca as dicas na tela.

**Jogar online, até 4 pessoas:** quem já está no jogo abre o menu de pausa, escolhe "Jogar online" e passa o código de 6 letras. Os outros escolhem "Entrar no jogo" na tela inicial e digitam o código. Mochila, dinheiro, casa e empresas são de cada um; as descobertas, as metas e o tempo são de todos. O mundo roda e fica salvo no aparelho de quem criou a sessão, que precisa continuar com o jogo aberto. Quem sai e volta pelo mesmo aparelho reencontra o seu personagem.

A câmera fica atrás de quem joga e "para a frente" é para onde ela olha. Ao construir, a vista passa sozinha para cima e depois volta.

**No celular** a tela tem controles próprios, em pé ou deitado: o polegar esquerdo anda (o direcional nasce onde você toca), o direito age, come e corre, arrastar o dedo no mundo gira a câmera e dois dedos aproximam. A barra de baixo abre as janelas mais usadas, e "Mais" traz todas as outras, a pausa, a troca de câmera e a tela cheia.

## Como funciona

- **Começo:** a tela mostra uma meta por vez, com prêmio. Há um velho que ensina o caminho, um cachorro para conquistar com comida (depois ele fareja baús, ruínas e pedras do céu) e, na primeira noite, algo cai do céu.
- **Mundo:** 256 × 192 quadros. Em volta do vale há tundra, savana, deserto, selva, campos dourados, terras vulcânicas e praia, cada um com clima, plantas, recursos, baús e ruínas próprios.
- **Outros povos:** quatro famílias começam com um fogo, como você. Elas colhem, dormem, erguem casas, têm filhos, viajam, trocam saberes, fundam aldeias novas e, em cerca de 150 dias, chegam à sociedade moderna. Dá para trocar mercadorias, atender pedidos, ensinar, aprender, presentear, festejar e chamar gente para morar com você.
- **Descobertas:** são 101, sem níveis nem eras. Cada uma nasce do que você viveu (colher, fabricar, construir, explorar), vira uma ideia e precisa ser testada com material de verdade. A tentativa pode falhar e gastar metade. Dinheiro não compra saber. O painel Descobertas reúne ideias, árvore, achados e diário.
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
| `src/frontier` | O jogo em si: descobertas, exploração, fogo, energia, tarefas da equipe, colonos, comércio, outros povos (`clans.js`) e acontecimentos (`wonders.js`) |
| `src/world` | Terreno, recursos, colisão e caminhos |
| `src/play` | O que cada jogador pode fazer (`Actions`, `CityActions`, `FrontierActions`), assento de cada jogador (`Seat`) e modo de construção (`Builder`) |
| `src/rendering` | Desenho do mundo, das pessoas, dos prédios e dos ícones |
| `src/render3d` | A cena em 3D: motor WebGL2 próprio, terreno, natureza, pessoas, prédios e móveis. Usa os mesmos dados e desenhos de `src/rendering`, que segue valendo sem placa de vídeo ou com `?2d` no endereço (`?3d` força o 3D) |
| `src/ui` | Moldura da interface, painéis (`panels/`), gráficos e comandos |
| `src/net` | Jogo online: ligação entre aparelhos (`Wire`), o que muda no mundo (`Mirror`), quem cria a sessão (`Session`) e quem entra (`Link`). `?net=local` liga duas abas do mesmo navegador, para testes |
| `src/core` | Entrada, som, salvamento e utilidades |

Para expandir, comece por `src/data`: um item, receita ou descoberta novo passa a valer para moradores, mercado e painéis. Item novo também precisa de um ícone em `src/rendering/ItemIcons.js`, e construção nova, de uma aparência em `src/rendering/Buildings.js` e um modelo em `src/render3d/buildings.js`. Móvel sem modelo próprio ganha volume a partir do desenho plano.

## Testes

`npm install && npm test` roda o Playwright: começo, telas, sobrevivência, indústria, falência, povoado, outros povos, biomas, salvamento e jogo online. `tests/checks.js` e `tests/online.js` reúnem as conferências e `tests/folk.js` acompanha os outros povos por muitos dias. `tests/pioneer.js` é um jogador automático que parte do zero, sem trapaças, e devolve as descobertas em que travou.

## Limites atuais

- A população vai até cerca de 90 habitantes.
- Os outros povos somam até cerca de 120 pessoas. As comunidades do comércio de caravanas continuam fora do mapa.
- Há um save, guardado no navegador usado.
- O jogo online liga um aparelho direto no outro (WebRTC). Só a apresentação passa pelo serviço público e gratuito do PeerJS, que pode ficar fora do ar. Não há servidor de retransmissão: entre algumas redes de celular ou de empresa a ligação não se forma. O mesmo Wi-Fi é o mais garantido.
- Na sessão online, quem criou o jogo manda na velocidade do tempo, e o mundo não continua sem essa pessoa.
- As lojas dos moradores abrem e quebram com frequência.
