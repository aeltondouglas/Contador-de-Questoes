// Service worker: o clique no ícone da extensão mostra/oculta a janelinha.
// A janelinha em si é o widget.js, injetado nas páginas.

const CHAVE = 'contadorQuestoes';

function lerEstado() {
  return new Promise((resolve) => {
    chrome.storage.local.get(CHAVE, (r) => {
      const e = r && r[CHAVE];
      resolve(e && typeof e === 'object' ? e : { visivel: true, pos: null, registros: [] });
    });
  });
}

function gravarEstado(estado) {
  return new Promise((resolve) => chrome.storage.local.set({ [CHAVE]: estado }, resolve));
}

// Alterna a visibilidade. Ao mostrar, garante que a página atual tenha o widget
// (útil para abas que já estavam abertas antes de instalar/atualizar a extensão).
async function alternarJanelinha(tab) {
  const atual = await lerEstado();
  const novo = { ...atual, visivel: !atual.visivel };
  await gravarEstado(novo);

  if (novo.visivel && tab && tab.id != null) {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['widget.js'] });
    } catch (e) {
      // páginas internas do Chrome (chrome://, Web Store etc.) não aceitam scripts
    }
  }
  return novo.visivel;
}

chrome.action.onClicked.addListener((tab) => {
  alternarJanelinha(tab);
});

// Exposto para testes e para o console do service worker
self.alternarJanelinha = alternarJanelinha;
