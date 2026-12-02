# Mapas estelares do memorial Para Sempre, Cris

Os dois mapas são calculados a partir de estrelas catalogadas. Não há pontos
aleatórios apresentados como estrelas reais. O resultado é entregue em SVG,
sem chamadas externas, dependências no navegador ou custo de cálculo por visita.

## Datas e hipóteses

| Mapa | Referência local | Conversão para UTC | Coordenadas urbanas |
| --- | --- | --- | --- |
| Nascimento | Cascavel, 18/12/1988, **11h00 da manhã** | 18/12/1988 13h00 UTC | −24,956°, −53,455° |
| Passagem | Foz do Iguaçu, 19/01/2026, 17h45 | 19/01/2026 20h45 UTC | −25,548°, −54,588° |

**O horário de nascimento de 11h00 foi informado pela família.** O mapa da
abertura foi recalculado para esse horário. Em dezembro de 1988 havia horário de
verão no Paraná; por isso a conversão é UTC−02 e não UTC−03. A zona histórica
usada é `America/Sao_Paulo`, e 11h00 locais correspondem a 13h00 UTC.

Os dois horários ocorreram durante o dia. Na passagem, o Sol estava
aproximadamente 22,5° acima do horizonte. Portanto, ambos os mapas mostram as
posições calculadas das estrelas, **sem representar a visibilidade delas à luz
do dia**. Essa observação deve acompanhar os mapas. As alturas calculadas do Sol
para cada momento estão registradas em `public/stars/sky-metadata.json`.

As coordenadas são as referências urbanas IBGE publicadas pelo UNGEGN, não
coordenadas de um hospital ou de um endereço confirmado pela família.

## Como os mapas foram construídos

O recorte HYG 4.1 contém as estrelas de magnitude visual até 5,5, com o Sol
excluído. As coordenadas e velocidades tridimensionais J2000 foram propagadas
linearmente para cada data. O Astronomy Engine transforma as posições do
referencial equatorial J2000 para o horizonte local, incluindo precessão,
nutação e rotação sideral. A carta mostra apenas estrelas de altitude geométrica
igual ou superior a zero.

A projeção é azimutal equidistante, com zênite no centro e horizonte no círculo.
É a orientação de quem olha para cima: norte acima, leste à esquerda, sul abaixo
e oeste à direita. Os traçados das constelações são linhas convencionais do
d3-celestial, também transformadas para a data; não são limites oficiais de áreas.

A posição das estrelas não considera paralaxe anual nem aberração anual. Não
modelamos refração atmosférica, relevo, nuvens, poluição luminosa ou extinção.
O tamanho e o brilho gráficos dos pontos são estilizados a partir das magnitudes.
Lua, Sol e planetas não estão desenhados.

## Reprodução

Use Python 3.9 ou superior com dados IANA de fusos horários disponíveis. O site
não precisa de Python: este script é usado apenas para regenerar os arquivos.

```sh
python3 scripts/stars/generate_maps.py public/stars
```

Em Windows, caso `zoneinfo` informe ausência da zona, instale `tzdata` para esse
Python (`python -m pip install tzdata`). Os SVGs já gerados funcionam normalmente
sem instalar nada.

O pacote inclui o recorte do catálogo, o arquivo de linhas das constelações,
o Astronomy Engine e suas licenças. A geração funciona offline. O JSON
`sky-metadata.json` guarda os parâmetros e hashes das entradas. O arquivo
`sky-verification.json` registra os testes de fuso, projeção, consistência de
transformações e comparação independente com a fórmula sideral publicada pelo USNO.

## Crédito e licenças

**Texto curto para os créditos do site:**

> Dados estelares: HYG 4.1, David Nash / Astronomy Nexus (CC BY-SA 4.0).
> Cálculos: Astronomy Engine, Don Cross (MIT).
> Traçados das constelações: d3-celestial, Olaf Frohn (BSD-3-Clause).

Os SVGs e o recorte derivado do HYG são disponibilizados sob
[Creative Commons Attribution-ShareAlike 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
Modificações feitas: seleção de magnitude, propagação e projeção das posições,
recorte pelo horizonte e desenho da carta. Essa licença é aplicada a esses
arquivos; as fotos e os relatos da família mantêm seus respectivos direitos.

Fontes primárias:

- [Catálogo HYG 4.1: campos, origem e licença](https://github.com/astronexus/HYG-Database/blob/main/hyg/README.md).
- [Astronomy Engine](https://github.com/cosinekitty/astronomy) e [referência Python](https://github.com/cosinekitty/astronomy/blob/master/source/python/README.md).
- [Traçados d3-celestial](https://github.com/ofrohn/d3-celestial/blob/master/data/constellations.lines.json) e [licença](https://github.com/ofrohn/d3-celestial/blob/master/LICENSE).
- [Fusos históricos IANA: América do Sul](https://github.com/eggert/tz/blob/main/southamerica).
- [Cascavel: referência IBGE no UNGEGN](https://ungegn.un.org/dashboard/cities/details?id=866).
- [Foz do Iguaçu: referência IBGE no UNGEGN](https://ungegn.un.org/dashboard/cities/details?id=893).
- [US Naval Observatory: cálculo de tempo sideral](https://aa.usno.navy.mil/faq/GAST).
