# Contador de Questões (v2)

Janelinha flutuante que fica por cima das páginas para contar as questões do dia.

## Instalação
1. Abra `chrome://extensions`.
2. Ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta `contador-questoes`.

## Uso
- A janelinha aparece no canto superior direito de qualquer página.
- **Arraste** pela barra de título para qualquer posição. A posição é lembrada.
- **+ Acerto** soma uma questão acertada. **− Erro** soma uma questão errada.
- O número grande é o **total de questões de hoje**. Abaixo aparecem os acertos e erros.
- **Correção** apaga o último registro de hoje. Pode ser repetido.
- Só fecha pelo **×** da própria janelinha.
- Clicar no ícone da extensão na barra do Chrome mostra ou oculta a janelinha.

## Arquivos
- `manifest.json`: configuração (Manifest V3).
- `background.js`: ícone da barra do Chrome (mostrar/ocultar).
- `widget.js`: a janelinha, com CSS embutido (isolada num Shadow DOM).
- `icons/`: ícones da extensão.

Os dados ficam em `chrome.storage.local`, neste computador.
