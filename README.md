# Contador de Questões

Janela flutuante que sobrepõe as páginas de questionários e conta as questões que você acerta e erra no dia. Excelente para concurseiros e estudantes de vestibular!

## Recursos

- **Janela sobre a página**: aparece no canto superior direito de qualquer site, isolada do CSS da página (Shadow DOM).
- **Arrastável**: segure a barra de título e leve a janela para qualquer posição dentro do navegador. A posição é lembrada.
- **Só fecha pelo ×**: clicar na página não fecha a janela.
- **Acerto (+)** e **Erro (−)** lado a lado, cada um somando uma questão.
- **Total de questões de hoje**, com acertos, erros e porcentagem de acerto.
- **Correção**: apaga o último registro de hoje. Pode ser usada várias vezes, uma por vez, até apagar tudo do dia.
- **Mostrar/ocultar pelo ícone** da extensão na barra do Chrome.
- **Persistência**: contagens, posição e estado (visível ou não) ficam salvos entre recarregamentos e trocas de página.
- **Só conta o dia de hoje**: registros de dias anteriores são mantidos, mas não entram no total de hoje nem são apagados pela Correção.

## Instalação

1. Abra `chrome://extensions`.
2. Ative o **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e escolha a pasta `contador-questoes`.
4. Fixe o ícone da extensão na barra, se quiser.

Se já tinha uma versão anterior carregada, remova-a antes. Depois de editar os arquivos, clique em recarregar na extensão em `chrome://extensions` e recarregue a página.

## Como usar

| Ação | Como |
|---|---|
| Registrar questão acertada | Clique em **+ Acerto** |
| Registrar questão errada | Clique em **− Erro** |
| Desfazer o último registro de hoje | Clique em **Correção** (repita para desfazer mais) |
| Mover a janela | Arraste pela barra de título |
| Fechar a janela | Clique em **×** |
| Mostrar de novo | Clique no ícone da extensão na barra do Chrome |

## Estrutura dos arquivos

- `manifest.json`: configuração da extensão (Manifest V3). Declara as permissões `storage`, `activeTab` e `scripting`, e carrega `widget.js` em todas as páginas.
- `background.js`: service worker. Trata o clique no ícone da barra e mostra ou oculta a janela. Quando ela é mostrada, injeta `widget.js` na aba atual, para funcionar também em abas abertas antes da instalação.
- `widget.js`: a janela. Contém o CSS embutido, a lógica de contagem, a correção, o arraste e a sincronização entre abas.
- `icons/`: ícones 16, 32, 48 e 128 px.

## Dados

- Os registros ficam em `chrome.storage.local`, no próprio computador, sob a chave `contadorQuestoes`.
- Cada registro guarda o momento (`ts`) e o tipo (`acerto` ou `erro`). O dia é calculado pelo horário local.
- Nada é enviado para a internet.

## Limitações conhecidas

- Não há confirmação antes de apagar com a Correção.
- Duas abas gravando ao mesmo tempo, em um intervalo de milissegundos, podem perder um registro. Na prática, isso é raro.
- Em páginas internas do Chrome (`chrome://…`) e na Chrome Web Store a janela não aparece, porque o Chrome não permite extensões nelas.
- Testada no Chromium com um simulado em HTML local. Em sites reais, verifique se a janela não cobre algum elemento importante.
