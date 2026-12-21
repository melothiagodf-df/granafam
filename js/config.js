// Configuração do Nosso Bolso.
// FIREBASE: copie aqui o mesmo firebaseConfig do GranaFam.
// GOOGLE_CLIENT_ID: ID do cliente OAuth (tipo "Aplicativo da Web") criado no Google Cloud.
// CALENDAR_ID: ID da agenda compartilhada da família ("primary" usa a agenda principal de quem logou).

export const CONFIG = {
  // Modo teste neste aparelho: localStorage.setItem('nb-local','1') usa só o navegador, sem Firebase.
  FIREBASE: (typeof localStorage !== 'undefined' && localStorage.getItem('nb-local')) ? null : {
    apiKey: 'AIzaSyCPvz65aVIn9lxIALc4BcOY20PevqXStVA',
    authDomain: 'app-financeiro-6fad9.firebaseapp.com',
    databaseURL: 'https://app-financeiro-6fad9-default-rtdb.firebaseio.com',
    projectId: 'app-financeiro-6fad9',
    storageBucket: 'app-financeiro-6fad9.firebasestorage.app',
    messagingSenderId: '198432639758',
    appId: '1:198432639758:web:af27033bb21f7ffd51e55f'
  },
  DB_ROOT: 'nb',  // nó novo no Realtime Database; não mexe nos dados antigos do GranaFam
  GOOGLE_CLIENT_ID: '198432639758-8ost7mbe8vhdpvfe3ob9qll3vvkjahsu.apps.googleusercontent.com',
  CALENDAR_ID: '9144e67d341afa60a6cb0214edbd292ace8690f75666a5b4d811d9154984466e@group.calendar.google.com', // agenda compartilhada "Família"
  PESSOAS: [
    { id: 'T', nome: 'Thiago' },
    { id: 'N', nome: 'Nataly' }
  ],
  CHECKIN_HORAS: 48
};
