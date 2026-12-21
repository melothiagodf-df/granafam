// Aba Dinheiro: o app de finanças (ciclos dos cartões, competência, parcelas, 60/10/10/20, simulador, importação)
// roda dentro de um quadro fixo, sempre o mesmo (não recarrega a cada atualização da tela).
export function mostrarFinancas(mostrar) {
  let f = document.getElementById('fin-frame');
  if (!f && !mostrar) return;
  if (!f) {
    f = document.createElement('iframe');
    f.id = 'fin-frame'; f.title = 'Dinheiro'; f.src = 'financas/index.html';
    f.style.cssText = 'position:fixed;left:0;right:0;top:0;width:100%;border:0;z-index:10;background:#F4F1EA;bottom:calc(70px + env(safe-area-inset-bottom, 0px));height:calc(100dvh - 70px - env(safe-area-inset-bottom, 0px))';
    document.body.appendChild(f);
  }
  f.style.display = mostrar ? 'block' : 'none';
}

export default {
  render() { return ''; },
  depois() { mostrarFinancas(true); }
};
