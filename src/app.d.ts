declare global {
  namespace App {
    interface PageState {
      /** Modo aberto na prateleira da página inicial: o voltar do navegador fecha. */
      choice?: import('$lib/game/homeCopy').HomeChoice;
    }
  }
}

export {};
