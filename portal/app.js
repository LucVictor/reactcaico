// Portal de escolha da versão (computador ou celular).
// A escolha fica em localStorage["caico:portal:versao"] com "desktop" ou "mobile".
(function () {
  var STORAGE_KEY = "caico:portal:versao";
  var config = window.CAIKO_PORTAL_CONFIG || {};
  var urls = {
    desktop: config.webUrl || "/web/",
    mobile: config.mobileUrl || "/mobile/",
  };

  function lerEscolha() {
    try {
      var valor = localStorage.getItem(STORAGE_KEY);
      return valor === "desktop" || valor === "mobile" ? valor : null;
    } catch (erro) {
      return null;
    }
  }

  function salvarEscolha(versao) {
    try {
      localStorage.setItem(STORAGE_KEY, versao);
    } catch (erro) {
      // Armazenamento indisponível: segue sem salvar.
    }
  }

  function abrirVersao(versao) {
    salvarEscolha(versao);
    window.location.replace(urls[versao]);
  }

  // ?escolher=1 (ou /escolher) força a tela de escolha, mesmo com escolha salva.
  var params = new URLSearchParams(window.location.search);
  var forcarEscolha =
    params.get("escolher") === "1" || /\/escolher\/?$/.test(window.location.pathname);

  if (!forcarEscolha) {
    var salva = lerEscolha();
    if (salva) {
      window.location.replace(urls[salva]);
      return;
    }
  }

  var botoes = document.querySelectorAll("[data-version]");
  for (var i = 0; i < botoes.length; i++) {
    botoes[i].addEventListener("click", function (evento) {
      var versao = evento.currentTarget.getAttribute("data-version");
      if (versao === "desktop" || versao === "mobile") {
        abrirVersao(versao);
      }
    });
  }
})();
