# Andaimes VR

[Visitar o site](https://andaimes-volta-redonda.pages.dev/) · [Abrir o catálogo](https://andaimes-volta-redonda.pages.dev/#catalogo)

Desenvolvi do zero o site de uma empresa de locação de equipamentos para construção em Volta Redonda. Conversei com o cliente sobre os ajustes, implementei a interface e publiquei o site no Cloudflare Pages.

## Como funciona o orçamento

Quem já sabe o que quer pode abrir o WhatsApp direto pelo cartão do produto. Para um pedido mais detalhado, o formulário reúne as informações que a equipe de atendimento precisa para iniciar a cotação.

| Campo | Exemplo de preenchimento |
| --- | --- |
| Equipamento | Andaime 1 × 1,5 m |
| Quantidade | 10 peças |
| Período | 15 dias |
| Cidade da obra | Volta Redonda |

O site monta a mensagem e abre a conversa. O cliente pode revisar o texto antes de enviá-lo. A empresa confirma o preço e a disponibilidade pelo WhatsApp.

## Decisões de implementação

- **Um único catálogo.** A mesma lista em JavaScript gera os cartões e as opções do formulário. Ao incluir um produto, ele aparece nos dois lugares.
- **Filtros por categoria.** Os 15 itens estão distribuídos entre andaimes, acessórios, escoramento e elevação. O filtro altera os cartões visíveis sem recarregar a página e indica a seleção com `aria-pressed`.
- **Integração com o WhatsApp.** O formulário usa `FormData` para ler os campos e `encodeURIComponent` para preservar acentos, espaços e quebras de linha no link da conversa.
- **Navegação em telas pequenas.** O menu pode ser fechado com a tecla Esc. O CSS também leva em conta a preferência por movimento reduzido.
- **Acompanhamento do uso.** Eventos de abertura do catálogo, seleção de categoria e início do formulário permitem acompanhar as etapas anteriores ao contato. A abertura da conversa não comprova que a mensagem foi enviada.

## Como conferir

1. No catálogo, selecione **Elevação**. A mini grua deve permanecer visível.
2. Volte a **Todos** e confira os 15 itens.
3. No formulário, escolha o equipamento e preencha os demais campos. Ao continuar, confira os dados na mensagem do WhatsApp. Para testar, basta fechar a conversa sem enviar.

[Ver os testes automatizados em JavaScript e Playwright](../testes/README.md)

[Voltar ao perfil](../README.md)
