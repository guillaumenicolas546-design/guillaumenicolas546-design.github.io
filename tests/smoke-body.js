// Corps des tests de fumée, concaténé APRÈS le script de l'app (même portée).
globalThis.__done = (async () => {
  const R = [];
  const ok = (n, c) => { R.push([n, !!c]); };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const q = s => document.querySelector(s);
  const qa = s => document.querySelectorAll(s);
  const tileOf = id => qa('#car-series .tile').find(t => t.dataset.serie === id);
  const key = d => qa('.keygrid button').find(b => b.textContent === d).click();
  const pin = code => code.split('').forEach(key);

  // 0. démarrage (localStorage bloqué : simule l'aperçu canvas)
  ok('démarrage: écran profils actif', q('#s-profils') && q('#s-profils').classList.contains('on'));
  ok('démarrage: 4 tuiles profils (parents + Anélia + Méwen + ajouter)', qa('#pgrid .prof').length === 4);
  ok('version affichée aussi sur la page des profils', !!q('#ver-label2') && q('#ver-label2').textContent.includes(CONFIG.APP_VERSION));
  ok('avatars photo de Méwen et Anélia appliqués', S.profiles.find(p=>/méwen/i.test(p.name)).av==='img:a9' && S.profiles.find(p=>/anélia/i.test(p.name)).av==='img:a10');
  ok('avInner gère le préfixe svg:', avInner({av:'svg:chien'})===AV.chien);
  ok('avatars objets/animaux proposés', Object.keys(AV).length >= 12);
  ok('transitions adoucies (scrIn .75s, fadeUp .85s, popIn .7s)', __html.indexOf('animation:scrIn .75s')!==-1 && __html.indexOf('fadeUp .85s')!==-1 && __html.indexOf('popIn .7s')!==-1);
  ok('paysage supporté (media query orientation:landscape + manifest any + déblocage orientation)', __html.indexOf('@media (orientation:landscape)')!==-1 && __manifest.indexOf('"orientation": "any"')!==-1 && __html.indexOf('orientation.unlock')!==-1);
  ok('option FR/EN supprimée des réglages', __html.indexOf('seg-lang')===-1);
  ok('tuiles: image dédiée en plein cadre, plus de rond superposé', qa('#car-series .tile .tpast').length === 0 && __html.indexOf('.tpast') === -1);
  ok('image dédiée par série, embarquée style avatar (pastille img:s-*)', S.series.find(s=>s.id==='lya-machine').pastille==='img:s-lya-machine' && S.series.find(s=>s.id==='petites-betes').pastille==='img:s-petites-betes' && S.series.find(s=>s.id==='dragon-noir').pastille==='img:s-dragon-noir' && (()=>{ globalThis.AVATARS={'s-x':'data:image/jpeg;base64,QQQ'}; const c=coverHTML({pastille:'img:s-x'}); delete globalThis.AVATARS; return c.indexOf('data:image/jpeg;base64,QQQ')!==-1; })());
  ok('plus de texte "appuie sur play" en mode choix', __html.indexOf('Appuie sur ▶ pour écouter') === -1);
  ok('migration avatars rejouable après chargement Drive', (()=>{ S.profiles=[{id:'x',name:'Méwen',av:'cat'}]; migrateAvatars(); const r=S.profiles[0].av==='img:a9'; S.profiles=[{id:'anelia',name:'Anélia',age:7,av:'img:a10'},{id:'mewen',name:'Méwen',age:2,av:'img:a9'}]; renderProfils(); return r; })());
  ok('roues minuteur en snap (fluide)', __html.indexOf('scroll-snap-type:y mandatory')!==-1 && __html.indexOf('padding:66px 0')!==-1);

  // 1. profil Anélia -> accueil enfant
  q('[data-testid="prof-anelia"]').click();
  ok('accueil actif après choix du profil', q('#s-home').classList.contains('on'));
  ok('bonjour Anélia', q('#bonjour').textContent.includes('Anélia'));
  ok('nav cachée en mode enfant', q('#nav').style.display === 'none');
  ok('8 catégories', qa('#cats .cat').length === 8);
  ok('3 séries visibles à 7 ans', qa('#car-series .tile').length === 3);
  ok('tuile Lya avec badge à choix et dès 4 ans', tileOf('lya-machine').textContent.includes('à choix') && tileOf('lya-machine').textContent.includes('4 ans'));

  // 2. bouton robot : cycle à 3 états (écoute simple -> composer d'abord -> au fil de l'eau)
  ok('robot: état initial = écoute simple (off)', S.interMode === 'off' && !document.body.classList.contains('inter'));
  q('[data-testid="btn-inter"]').click();
  ok('robot -> composer d\'abord (défaut : classe body inter + bouton vert)', S.interMode === 'upfront' && document.body.classList.contains('inter') && q('#btn-inter').classList.contains('inter-on') && !q('#btn-inter').classList.contains('inter-onfly'));
  ok('mode choix: seule l\'histoire à choix reste visible', qa('#car-series .tile').length === 1 && !!tileOf('lya-machine') && !tileOf('petites-betes'));
  q('[data-testid="btn-inter"]').click();
  ok('robot -> au fil de l\'eau (bouton accent, toujours classe inter, tuiles filtrées pareil)', S.interMode === 'onfly' && document.body.classList.contains('inter') && q('#btn-inter').classList.contains('inter-onfly') && qa('#car-series .tile').length === 1);
  q('[data-testid="btn-inter"]').click();
  ok('robot -> retour écoute simple: 3 tuiles de retour, classe body retirée', S.interMode === 'off' && qa('#car-series .tile').length === 3 && !document.body.classList.contains('inter'));
  ok('migration ancien booléen S.inter -> interMode', (() => { const keep = S.interMode; delete S.interMode; S.inter = true; normalizeInterMode(S); const r1 = S.interMode === 'upfront' && S.inter === undefined; delete S.interMode; S.inter = false; normalizeInterMode(S); const r2 = S.interMode === 'off'; S.interMode = keep; return r1 && r2; })());

  // 3. filtre catégorie bricolo
  q('[data-testid="cat-bricolo"]').click();
  ok('filtre catégorie: 1 seule série', qa('#car-series .tile').length === 1 && !!tileOf('lya-machine'));
  q('[data-testid="cat-tout"]').click();
  ok('retour catégorie tout: 3 séries', qa('#car-series .tile').length === 3);

  // 4a. mode écoute simple (robot éteint) : l'histoire à choix s'ouvre comme une histoire normale
  tileOf('lya-machine').click();
  ok('écran série ouvert', q('#s-serie').classList.contains('on'));
  ok('page série: carrousel de pastilles rondes par épisode, pas de lignes texte', !!q('#ep-carrousel') && qa('#ep-carrousel .epitem').length === 1 && !!q('[data-testid="ep-lya-machine-ep1"]') && qa('#ep-list .eprow').length === 0);
  ok('plus de grande pastille dans l\'en-tête de la page série', __html.indexOf('seriehead') === -1 && __html.indexOf('serie-past') === -1);
  q('[data-testid="ep-lya-machine-ep1"]').click();
  ok('mode simple: lecteur normal ouvert (pas l\'écran interactif)', q('#s-player').classList.contains('on') && !q('#s-inter').classList.contains('on'));
  ok('pas de démarrage auto : on attend le bouton play', playing === false && !!linState && linState.node === 's1');
  q('[data-testid="bigbtn"]').click();
  ok('bouton play démarre la lecture du nœud s1', playing === true);
  linDone(linState.ep.nodes[linState.node]); // simule la fin de la voix
  ok('mode simple: tirage au hasard avance le nœud', !!linState && linState.node !== 's1');
  q('[data-testid="player-close"]').click();
  ok('fermeture lecteur -> accueil', q('#s-home').classList.contains('on'));

  // 4b. mode choix (robot allumé) : choix AU DÉBUT façon Lunii, puis lecture enchaînée sans interaction
  q('[data-testid="btn-inter"]').click();
  tileOf('lya-machine').click();
  ok('mode choix: même présentation, la tuile ouvre la page série', q('#s-serie').classList.contains('on'));
  q('[data-testid="ep-lya-machine-ep1"]').click();
  ok('mode choix: écran interactif ouvert sans démarrer (attente du play)', q('#s-inter').classList.contains('on') && interWaitPlay === true && interPlaying === false);
  ok('sélection au début: aucun texte affiché (ni lu ni affiché), non cliquable', q('#ptext').style.display === 'none' && !q('#ptext').textContent && !q('#ptext').onclick && !q('#scene').onclick);
  ok('pas de case tirage au hasard', !q('#rand'));
  ok('barre inter: bouton play présent, barre visible avant le play', !!q('[data-testid="inter-play"]') && q('#ibar').disabled === false && q('#inter-bar').style.display !== 'none');
  q('[data-testid="inter-play"]').click(); // démarre la sélection des choix au début
  ok('sélection: carrousel des 3 choix du nœud s1, barre de lecture masquée, aucun son lancé', qa('#carrousel .chitem').length === 3 && q('#inter-bar').style.display === 'none' && interPlaying === false);
  ok('carrousel: marges 20% + tuiles 100% (grandes icônes, dernier choix centrable)', __html.indexOf('padding:18px 20% 22px') !== -1 && __html.indexOf('.chitem{flex:0 0 100%;') !== -1);
  ok('icônes = images choix/*.jpg', qa('#carrousel .chitem img').length === 3 && q('#carrousel .chitem img').getAttribute('src').indexOf('choix/') === 0);
  ok('icSrc: repli par label quand pas de ic', (() => { globalThis.CHOIX_IMG = { cabane: 'data:image/jpeg;base64,AAAA' }; const s = icSrc({ label: 'Une cabane' }); delete globalThis.CHOIX_IMG; return s === 'data:image/jpeg;base64,AAAA'; })());
  qa('#carrousel .chitem')[0].click(); // valide « Une cabane » (icône 0 centrée dans le shim) -> a1
  ok('choix cabane -> carrousel des 2 choix du nœud a1, aucun texte affiché', qa('#carrousel .chitem').length === 2 && q('#ptext').style.display === 'none' && !q('#ptext').textContent);
  qa('#carrousel .chitem')[0].click(); // « Une fenêtre ronde » -> a2 (1 seul choix, auto) -> fin1 (FIN) : sélection terminée, lecture lancée
  ok('chemin s1,a1,a2,fin1 entièrement choisi au début: lecture lancée sans interaction', !!setupState && setupState.playing === true && setupState.path.join(',') === 's1,a1,a2,fin1' && interState.node === 's1' && interPlaying === true && q('#inter-bar').style.display !== 'none' && q('#ptext').style.display === 'none' && !q('#carrousel'));
  q('[data-testid="inter-play"]').click();
  ok('barre inter: pause -> classe play', q('#ibtn').className === 'play');
  { const dur0=interDur, play0=interPlaying;
    interDur=100; q('#ibar').max=100;
    seekInter(42);
    ok('barre inter: seek affiche 00:42', q('#itcur').textContent === '00:42');
    seekInter(999);
    ok('barre inter: seek au-delà de la durée clampé à la fin (01:40, pas 16:39)', q('#itcur').textContent === '01:40');
    // mode audio : la barre adopte la position du son et ne déplace jamais la lecture
    const a=audio; a.src='blob:test'; a.duration=20; a.currentTime=3; interMode='wall'; interDur=100; interEl=7; interPlaying=true;
    interTickFn();
    ok('barre inter: durée réelle mp3 -> ittot 00:20, max 20, curseur calé sur le son (00:03), lecture NON déplacée', q('#ittot').textContent==='00:20' && +q('#ibar').max===20 && q('#itcur').textContent==='00:03' && a.currentTime===3 && interMode==='audio');
    const nd=interState.node;
    seekInter(15);
    ok('barre inter: seek 15 en mode audio -> currentTime=15, itcur 00:15, nœud non terminé', a.currentTime===15 && q('#itcur').textContent==='00:15' && interState.node===nd && !q('#carrousel'));
    a.src=''; a.duration=0; interMode='wall'; interDur=dur0; interEl=0; interPlaying=play0;
  }
  q('[data-testid="inter-play"]').click();
  ok('barre inter: reprise -> classe pause', q('#ibtn').className === 'pause');
  q('[data-testid="inter-play"]').click(); // pause
  const c1 = q('#itcur').textContent;
  await sleep(700);
  ok('barre inter: pause fige le curseur', q('#itcur').textContent === c1);
  q('[data-testid="inter-play"]').click(); // reprise
  await sleep(1200);
  ok('barre inter: reprise relance le curseur', q('#itcur').textContent !== c1);
  ok('déblocage audio dans le geste (unlockAudio)', typeof unlockAudio === 'function');
  ok('durée estimée pour la synthèse vocale (ttsDur)', ttsDur('bonjour') >= 4);
  // lecture enchaînée le long du chemin choisi : fin de nœud -> nœud suivant, AUCUN carrousel de choix
  onNodeEnded(interState.ep.nodes[interState.node]); // simule la fin de la voix de s1
  ok('fin de s1 -> enchaînement auto sur a1, pas de carrousel', interState.node === 'a1' && !q('#carrousel'));
  onNodeEnded(interState.ep.nodes.a1);
  ok('fin de a1 -> a2 (choix unique posé au début)', interState.node === 'a2' && !q('#carrousel'));
  onNodeEnded(interState.ep.nodes.a2);
  ok('fin de a2 -> fin1', interState.node === 'fin1');
  onNodeEnded(interState.ep.nodes.fin1); // nœud FIN
  ok('nœud FIN -> message FIN affiché, lecture arrêtée', q('#choix').textContent.includes('FIN') && interPlaying === false);
  await sleep(2700);
  ok('après FIN -> retour automatique (écran interactif fermé)', !q('#s-inter').classList.contains('on') && setupState === null);
  ok("carrousel d'épisodes désarmé après l'ouverture (epCarState null)", epCarState===null);
  qa('#ep-carrousel .epitem')[0].click();
  ok("re-cliquer un épisode rouvre l'histoire : on re-choisit tout depuis le début (rien de sauvegardé)", q('#s-inter').classList.contains('on') && interWaitPlay === true && setupState === null);
  q('[data-testid="inter-back"]').click();
  ok('quitter -> retour à la page série', q('#s-serie').classList.contains('on'));
  q('[data-testid="btn-inter"]').click(); // upfront -> onfly
  q('[data-testid="btn-inter"]').click(); // onfly -> écoute simple
  ok('robot: cycle upfront -> onfly -> off (2 clics)', S.interMode === 'off' && !document.body.classList.contains('inter'));

  // 4c. câblage audio réel (chemin Drive audioFileId) en mode choix-au-début : sélection d'abord, lecture enchaînée ensuite
  drive.ready = true;
  drive.mediaUrl = async id => 'blob:fake-' + id;
  const epT = { id: 'ep-test', type: 'interactif', start: 's1', duree: 60, nodes: {
    s1: { texte: 'Nœud test, que choisis-tu ?', audio: 'audio/s1.mp3', audioFileId: 'F1', choix: [{ label: 'Une cabane', to: 'f1' }, { label: 'Une voiture', to: 'f2' }] },
    f1: { texte: 'FIN cabane', choix: [] }, f2: { texte: 'FIN voiture', choix: [] } } };
  const sT = { id: 's-test', titre: 'Test', categorie: 'bricolo', age: 4, interactif: true, gradient: ['#123456', '#654321'], episodes: [epT] };
  S.interMode = 'upfront'; syncInterUI();
  openInter(sT, epT);
  ok('pas de lecture auto à l\'ouverture (attente du play)', interWaitPlay === true && interPlaying === false && String(audio.src||'').indexOf('blob:') !== 0);
  q('[data-testid="inter-play"]').click(); // démarre la sélection au début
  ok('sélection: carrousel des 2 choix affiché AVANT toute lecture (pas de src audio)', qa('#carrousel .chitem').length === 2 && String(audio.src||'').indexOf('blob:') !== 0);
  qa('#carrousel .chitem')[0].click(); // -> f1 (FIN) : sélection terminée, lecture du chemin [s1, f1]
  await sleep(30);
  ok('chemin choisi -> lecture du nœud s1: src blob posé et onended câblé', String(audio.src).indexOf('blob:fake-F1') === 0 && typeof audio.onended === 'function');
  audio.onended(); // simule la fin réelle du mp3 de s1
  ok('fin du mp3 de s1 -> enchaînement auto sur f1, PAS de carrousel', interState.node === 'f1' && !q('#carrousel'));
  onNodeEnded(interState.ep.nodes.f1); // fin de f1 (nœud FIN)
  ok('nœud FIN -> message FIN, retour auto programmé', q('#choix').textContent.includes('FIN'));
  await sleep(2700);
  ok('après FIN -> écran interactif fermé automatiquement', !q('#s-inter').classList.contains('on'));
  closeInter();
  drive.ready = false;

  // 4c-bis. mode « au fil de l'eau » (robot : 2e état) : les choix sont proposés à la fin de chaque nœud
  S.interMode = 'onfly'; syncInterUI();
  {
    const sL = S.series.find(s => s.id === 'lya-machine'); const epL = sL.episodes[0];
    openInter(sL, epL);
    ok('onfly: écran ouvert, attente du play, titre « au fil de l\u2019eau », aucun texte affiché', q('#s-inter').classList.contains('on') && interWaitPlay === true && q('#inter-title').textContent.includes('fil de l\u2019eau') && q('#ptext').style.display === 'none');
    q('[data-testid="inter-play"]').click();
    ok('onfly: play lance la lecture directe du 1er nœud (pas de sélection upfront)', setupState === null && interState.node === 's1' && interPlaying === true && !q('#carrousel'));
    onNodeEnded(interState.ep.nodes.s1); // fin de la voix de s1
    ok('onfly: fin de s1 -> carrousel des 3 choix proposé, lecture en pause', qa('#carrousel .chitem').length === 3 && interPlaying === false && interState.node === 's1');
    qa('#carrousel .chitem')[0].click(); // « Une cabane » -> a1
    ok('onfly: choix cabane -> lecture de a1, carrousel refermé', interState.node === 'a1' && interPlaying === true && !q('#carrousel'));
    onNodeEnded(interState.ep.nodes.a1);
    ok('onfly: fin de a1 -> carrousel des 2 choix', qa('#carrousel .chitem').length === 2);
    qa('#carrousel .chitem')[0].click(); // « Une fenêtre ronde » -> a2
    onNodeEnded(interState.ep.nodes.a2); // a2 n'a qu'un seul choix -> enchaînement auto
    ok('onfly: nœud à 1 seul choix -> avance tout seul sur fin1', interState.node === 'fin1' && !q('#carrousel'));
    onNodeEnded(interState.ep.nodes.fin1); // nœud FIN
    ok('onfly: nœud FIN -> message FIN, lecture arrêtée', q('#choix').textContent.includes('FIN') && interPlaying === false);
    await sleep(2700);
    ok('onfly: après FIN -> écran interactif fermé automatiquement', !q('#s-inter').classList.contains('on'));
  }
  S.interMode = 'off'; syncInterUI(); renderCars();

  // 4d. handleToken résilient : un échec de loadAppData (ex. scope appdata refusé -> Drive 403) ne doit pas empêcher loadSeries
  const realLoadAppData = drive.loadAppData, realLoadSeries = drive.loadSeries, realSync = drive.syncAppData;
  drive.loadAppData = async () => { throw new Error('Drive 403'); };
  drive.loadSeries = async () => [{ id: 's-ok', titre: 'Série OK', categorie: 'aventure', age: 2, episodes: [] }];
  drive.syncAppData = async () => {};
  const ht = await handleToken({ access_token: 'tok-test' }, true);
  ok('handleToken: loadAppData en échec mais loadSeries exécuté (séries Drive chargées)', ht === true && S.series.length === 1 && S.series[0].titre === 'Série OK');
  ok('handleToken: l\'erreur appdata est consignée dans lastError', String(S.lastError || '').indexOf('loadAppData') === 0);
  drive.loadAppData = realLoadAppData; drive.loadSeries = realLoadSeries; drive.syncAppData = realSync;
  S.lastError = null; S.series = DEMO_SERIES; save(); renderCats(); renderCars(); drive.ready = false;

  // 4e. repli cover épisode : cover de sa saison d'abord, puis cover de la série
  drive.loadAppData = async () => {}; drive.syncAppData = async () => {};
  drive.loadSeries = async () => [{ id:'s-x', titre:'Série X', categorie:'aventure', age:2, coverUrl:'http://x/serie.jpg', saisons:[{num:1,titre:'Saison 1',coverUrl:'http://x/s1.jpg'}], episodes:[{id:'e1',saison:1,label:'S1:E1',titre:'Ep1'},{id:'e2',saison:2,label:'S2:E1',titre:'Ep2'}] }];
  await handleToken({ access_token: 'tok2' }, true);
  ok('handleToken: cover épisode = cover de sa saison si dispo, sinon cover série', S.series[0].episodes[0].coverUrl==='http://x/s1.jpg' && S.series[0].episodes[1].coverUrl==='http://x/serie.jpg');
  drive.loadSeries = realLoadSeries; drive.loadAppData = realLoadAppData; drive.syncAppData = realSync;
  S.series = DEMO_SERIES; save(); renderCats(); renderCars(); drive.ready = false;

  // 5. lecteur linéaire (démo simulée)
  q('[data-testid="serie-back"]').click();
  tileOf('petites-betes').click();
  q('[data-testid="ep-betes-ep1"]').click();
  ok('écran lecteur ouvert', q('#s-player').classList.contains('on'));
  ok('durée totale affichée', q('#ttot').textContent === '03:00');
  q('[data-testid="bigbtn"]').click();
  await sleep(2300);
  const t1 = q('#tcur').textContent;
  ok('progression simulée (00:01 ou 00:02)', t1 === '00:01' || t1 === '00:02');
  q('[data-testid="bigbtn"]').click();
  const t2 = q('#tcur').textContent;
  await sleep(1200);
  ok('pause fige le temps', q('#tcur').textContent === t2);
  q('[data-testid="player-close"]').click();
  ok('fermeture lecteur -> accueil', q('#s-home').classList.contains('on'));

  // 6. cadenas + PIN (déverrouillage profil)
  q('[data-testid="btn-lock"]').click();
  ok('pavé PIN ouvert', q('#pinpad').classList.contains('on'));
  pin('1234');
  ok('PIN 1234 -> écran profils', q('#s-profils').classList.contains('on'));

  // 7. espace parents : mauvais puis bon PIN
  q('[data-testid="btn-parents"]').click();
  pin('9999');
  ok('mauvais PIN: message d\'erreur', q('#pinmsg').textContent === 'PIN incorrect');
  pin('1234');
  ok('bon PIN -> réglages', q('#s-reglages').classList.contains('on'));
  ok('nav visible en mode parent', q('#nav').style.display === 'flex');
  ok('lignes réglages présentes', !!q('[data-testid="set-minuteur"]') && !!q('[data-testid="set-stockage"]') && !!q('[data-testid="set-nuit"]'));
  ok('version affichée dans les réglages', !!q('#ver-label') && q('#ver-label').textContent.includes(CONFIG.APP_VERSION));

  // 8. minuteur à molette
  q('[data-testid="set-minuteur"]').click();
  ok('écran minuteur', q('#s-minuteur').classList.contains('on'));
  ok('pastille Anélia = 1h 30min', q('[data-testid="tp-anelia"]').textContent.includes('1h 30min'));
  ok('pastille Méwen = 30min', q('[data-testid="tp-mewen"]').textContent.includes('30min'));
  q('[data-testid="wheel-anelia"]').click();
  ok('écran roue du minuteur', q('#s-timer').classList.contains('on'));
  qa('#wh .witem').find(w => w.dataset.i === '2').click();
  qa('#wm .witem').find(w => w.dataset.i === '3').click();
  ok('roue: item du milieu marqué onsel, plus de pastille selpill ni de .witem.sel', qa('#wh .witem')[2].classList.contains('onsel') && __html.indexOf('selpill') === -1 && __html.indexOf('.witem.sel') === -1);
  q('[data-testid="timer-start"]').click();
  ok('retour écran minuteur après démarrage', q('#s-minuteur').classList.contains('on'));
  ok('pastille Anélia = 2h 15min', q('[data-testid="tp-anelia"]').textContent.includes('2h 15min'));

  // 9. recherche (mode parent)
  q('[data-testid="nav-search"]').click();
  q('[data-testid="srch"]').input('dragon');
  ok('recherche "dragon" trouve le dragon', q('#srch-results').textContent.includes('Le dragon qui a peur du noir'));

  // 10. filtre par âge : Méwen (2 ans) ne voit pas l'histoire dès 4 ans
  goHome('mewen');
  ok('2 séries visibles à 2 ans', qa('#car-series .tile').length === 2);
  ok('Lya (dès 4 ans) cachée à Méwen', !tileOf('lya-machine'));

  // 11. minuteur depuis l'accueil enfant (PIN requis)
  goHome('anelia');
  q('[data-testid="btn-timer"]').click();
  ok('minuteur depuis accueil: PIN demandé', q('#pinpad').classList.contains('on'));
  pin('1234');
  ok('après PIN: roue du minuteur ouverte', q('#s-timer').classList.contains('on'));


  // 12. bouton minuteur avec état actif (comme le robot) quand un minuteur est réglé
  goHome('anelia');
  ok('minuteur réglé -> bouton minuteur actif (inter-on)', q('[data-testid="btn-timer"]').classList.contains('inter-on'));
  // 13. bouton accueil ramène à la page des profils
  S.mode='parent'; document.body.classList.remove('enfant'); show('s-reglages');
  q('[data-testid="nav-acc"]').click();
  ok('bouton accueil -> page des profils', q('#s-profils').classList.contains('on'));
  // 14. formulaire de profil : création avec image, nom, prénom, date de naissance
  globalThis.AVATARS = { a1: 'data:image/jpeg;base64,AAAA', a2: 'data:image/jpeg;base64,BBBB' };
  q('[data-testid="btn-add-profil"]').click();
  ok('formulaire profil ouvert', q('#s-prof').classList.contains('on'));
  ok('sélecteur: images embarquées + avatars svg (objets/animaux)', qa('#avgrid .avpick').length === 2 + Object.keys(AV).length && !!q('[data-testid="av-svg-chien"]'));
  q('[data-testid="pf-prenom"]').input('Léa');
  q('[data-testid="pf-nom"]').input('Martin');
  q('[data-testid="pf-dob"]').input('2020-06-15');
  q('[data-testid="av-a1"]').click();
  q('[data-testid="pf-save"]').click();
  ok('profil créé (nom complet, avatar image, âge depuis la date)', S.profiles.length === 3 && S.profiles[2].name === 'Léa Martin' && S.profiles[2].av === 'img:a1' && S.profiles[2].age === 6);
  ok('tuile du nouveau profil avec image', qa('#pgrid .prof').length === 5 && !!q('#pgrid .prof[data-pid="' + S.profiles[2].id + '"] .avimg'));
  // 15. mode normal : la phrase qui propose le choix n'est pas lue
  let lastTxt = null; const oldSpeak = speechSynthesis.speak.bind(speechSynthesis);
  speechSynthesis.speak = (u) => { lastTxt = u.text; };
  goHome('anelia');
  tileOf('lya-machine').click();
  q('[data-testid="ep-lya-machine-ep1"]').click();
  q('[data-testid="bigbtn"]').click(); // démarre la lecture
  ok('mode simple: texte lu sans la phrase de question', !!lastTxt && lastTxt.indexOf('?') < 0);
  speechSynthesis.speak = oldSpeak;
  // 16. mode choix : la barre de lecture est visible dans l'écran interactif
  q('[data-testid="player-close"]').click();
  q('[data-testid="btn-inter"]').click();
  tileOf('lya-machine').click();
  q('[data-testid="ep-lya-machine-ep1"]').click();
  ok('mode choix: écran interactif avec barre de lecture visible', q('#s-inter').classList.contains('on') && q('#inter-bar').style.display !== 'none');
  // 17. correspondance titre -> image cartoon embarquée (séries Drive sans pastille)
  ok('demoPastilleForTitre: série Lya -> img:s-lya-machine', demoPastilleForTitre('Lya et la machine à merveilles') === 'img:s-lya-machine');
  ok('demoPastilleForTitre: insensible aux accents/espaces', demoPastilleForTitre('  lya ET la machine a merveilles ') === 'img:s-lya-machine');
  ok('demoPastilleForTitre: titre inconnu -> null', demoPastilleForTitre('Une histoire inconnue') === null);
  // libellé d'épisode lisible + tuile avec texte hors image
  ok('epLabelHR: S1:E1 -> Saison 1 épisode 1', epLabelHR('S1:E1')==='Saison 1 épisode 1' && epLabelHR('S2:E12')==='Saison 2 épisode 12' && epLabelHR('')==='' && epLabelHR('x')==='x');
  { const fake={episodes:[{label:'S1:E3',titre:'c'},{label:'S2:E1',titre:'d'},{label:'S1:E1',titre:'a'},{label:'S1:E2',titre:'b'},{saison:1,_dirName:'ep-10',titre:'e'}]}; trierEpisodes(fake); ok('trierEpisodes: tri croissant (saison, n°) depuis label S:E puis dossier ep-N', fake.episodes.map(e=>e.label||e._dirName).join(',')==='S1:E1,S1:E2,S1:E3,ep-10,S2:E1'); }
  ok('tuile: label sous l\'image (static), cov en bloc relatif', __html.indexOf('.tile .lab{position:static')>=0 && __html.indexOf('.tile .cov{position:relative')>=0);
  globalThis.AVATARS['s-lya-machine'] = 'data:image/jpeg;base64,LYA';
  ok('serieImgSrc: pastille embarquée prioritaire sur coverUrl', serieImgSrc({pastille:'img:s-lya-machine', coverUrl:'http://x/cover.jpg'}) === 'data:image/jpeg;base64,LYA');
  // 18. repli image cartoon par catégorie (histoires sans pastille ni cover)
  globalThis.AVATARS['s-cat-aventure'] = 'data:image/jpeg;base64,AV';
  ok('serieImgSrc: repli catégorie quand ni pastille ni cover', serieImgSrc({categorie:'aventure'}) === 'data:image/jpeg;base64,AV');
  ok('serieImgSrc: coverUrl prioritaire sur le repli catégorie', serieImgSrc({categorie:'aventure', coverUrl:'http://x/c.jpg'}) === 'http://x/c.jpg');
  // 17b. une image par saison/thème : cover du dossier saison-N prioritaire sur la tuile
  const sSai = { id:'s-sai', titre:'Série Saisons', categorie:'aventure', age:2, coverUrl:'http://x/serie.jpg', saisons:[{num:1,titre:'Saison 1',coverUrl:'http://x/s1.jpg'},{num:2,titre:'Saison 2',coverUrl:'http://x/s2.jpg'}], episodes:[{id:'e1',saison:1},{id:'e2',saison:2}] };
  ok('albumsOf: 2 saisons -> 2 tuiles, 0/1 saison -> 1 tuile', albumsOf(sSai).length===2 && albumsOf({id:'s',saisons:[]}).length===1 && albumsOf({id:'s',saisons:[{num:1}]}).length===1);
  ok('tileImgSrc: cover de la saison prioritaire sur le cover série', tileImgSrc(sSai, sSai.saisons[0])==='http://x/s1.jpg' && tileImgSrc(sSai, sSai.saisons[1])==='http://x/s2.jpg');
  ok('tuile de saison: libellé « Série — Saison N », data-saison et image de la saison', (()=>{ const h=tileHTML(sSai, sSai.saisons[1], false); return h.indexOf('Série Saisons — Saison 2')!==-1 && h.indexOf('data-saison="2"')!==-1 && h.indexOf('url(http://x/s2.jpg)')!==-1; })());
  const sMono = { id:'s-mono', titre:'Série Mono', categorie:'aventure', age:2, coverUrl:'http://x/serie.jpg', saisons:[{num:1,titre:'Saison 1',coverUrl:'http://x/s1.jpg'}], episodes:[{id:'e1',saison:1}] };
  ok('1 seule saison -> 1 tuile, image de la saison prioritaire, libellé = titre de la série', albumsOf(sMono).length===1 && tileImgSrc(sMono, sMono.saisons[0])==='http://x/s1.jpg' && tileHTML(sMono, sMono.saisons[0], true).indexOf('Série Mono<')!==-1);
  ok('tileImgSrc sans cover de saison -> repli cover série', tileImgSrc({id:'s', coverUrl:'http://x/c.jpg', saisons:[{num:1}]}, {num:1})==='http://x/c.jpg');
  ok('saisonOf: num connu -> saison, inconnu -> null', saisonOf(sSai,2)===sSai.saisons[1] && saisonOf(sSai,9)===null);
  const sv=S.series; S.series=[sSai];
  openSerie('s-sai', 2);
  ok('openSerie(saison 2): carrousel filtré sur la saison 2', !!epCarState && epCarState.items.length===1 && epCarState.items[0].id==='e2');
  ok('2 saisons -> puces de changement (Toutes + 2 saisons)', qa('#saison-chips .chip').length===3);
  qa('#saison-chips .chip')[1].click(); // puces : [Toutes, saison 1, saison 2]
  ok('puce saison 1 -> carrousel filtré sur la saison 1', curSaison===1 && !!epCarState && epCarState.items.length===1 && epCarState.items[0].id==='e1');
  openSerie('s-sai');
  ok('openSerie sans saison: tous les épisodes, puce « Toutes » active', curSaison===null && epCarState.items.length===2 && qa('#saison-chips .chip')[0].classList.contains('on'));
  epCarState=null; S.series=sv; renderCars(); show('s-home');
  // 19. seek : le curseur de la barre de lecture fonctionne (avec audio, sans duree connue, sans audio)
  audio.src='x'; audio.duration=200; audio.currentTime=0; total=0;
  seek(50);
  ok('seek audio: currentTime positionné même si total=0', audio.currentTime===50);
  ok('seek: barre et temps affichés', q('#pbar').value==50 && q('#tcur').textContent==='00:50');
  audio.removeAttribute('src'); audio.duration=0; total=0; seek(30);
  ok('seek sans audio: curseur conservé (horloge murale)', cur===30 && q('#pbar').value==30);
  // pendant un drag (barDrag=true), seek met à jour cur/audio mais n'écrase pas le .value du slider
  barDrag=true; q('#pbar').value=5; seek(40);
  ok('seek pendant drag: cur=40 mais pbar.value non écrasé (reste 5)', cur===40 && q('#pbar').value==5);
  barDrag=false; seek(45);
  ok('seek hors drag: pbar.value suit (45)', q('#pbar').value==45);
  seek(0); total=0;
  // 20. load() purge les blob:/data: média morts (covers/voices) -> repli pastille/catégorie ; save() ne les persiste pas
  storeSet(JSON.stringify({played:[], series:[{titre:'x', coverUrl:'blob:dead', categorie:'aventure', saisons:[{num:1,coverUrl:'data:image/png;base64,QQ'}], episodes:[{coverUrl:'data:image/jpeg;base64,ZZ'}]}], voices:{a:'blob:z', b:'data:ok'}}));
  const s2 = load();
  ok('load: blob:/data:image coverUrl série/saison/épisode/voices purgés, le reste intact', s2.series[0].coverUrl===null && s2.series[0].saisons[0].coverUrl===null && s2.series[0].episodes[0].coverUrl===null && !('a' in s2.voices) && s2.voices.b==='data:ok');
  const origSeries=S.series; S.series=[{titre:'x', categorie:'aventure', coverUrl:'data:image/png;base64,AA', episodes:[]}]; save();
  const s3 = JSON.parse(storeGet());
  ok('save: coverUrl data: non persistée dans localStorage', s3.series[0].coverUrl===null);
  S.series=origSeries;
  storeSet(JSON.stringify(S));
  // 21. nœud FIN arrête la lecture en mode simple (pas de boucle auto sur Rejouer)
  linState = {serie:S.series[0], ep:S.series[0].episodes[0], node:'fin2'};
  playing = true;
  linDone({texte:'FIN. Rejouer ?', choix:[{label:"Rejouer l'histoire", to:'s1'}]});
  ok('FIN en mode simple: lecture arrêtée, pas de boucle', playing===false);
  linState=null; playing=false;
  // 22. connexion Google : jamais de popup automatique ; ligne Compte (zone PIN parent) = rafraîchissement silencieux si déjà connecté
  ok('row-compte: onclick=accountRow (pas connectGoogle direct)', __html.indexOf('id="row-compte" onclick="accountRow()"')!==-1);
  let consentCalls=0;
  tokenClient={ requestAccessToken(o){ if(o.prompt==='consent') consentCalls++; } };
  await handleToken({ error:'interaction_required' }, true);
  ok('échec de reconnexion silencieuse: aucun retrait à prompt consent (jamais de popup auto), needReconnect signalé', consentCalls===0 && S.needReconnect===true);
  ok('login_hint câblé dans initTokenClient ET requestAccessToken (jamais de sélecteur de compte en silencieux)', (__html.match(/login_hint: accountHint\(\)/g)||[]).length===2 && typeof accountHint==='function');
  const accSave=S.account;
  S.account='guillaume.nicolas546@gmail.com';
  ok('accountHint: compte email connu -> hint', accountHint()==='guillaume.nicolas546@gmail.com');
  S.account='compte Google';
  ok('accountHint: valeur non-email -> undefined (pas de hint invalide)', accountHint()===undefined);
  S.account=accSave;
  let cgArg='none'; const origCG=connectGoogle;
  connectGoogle=(silent)=>{ cgArg=(silent===undefined? 'manuel' : silent); };
  drive.ready=true; accountRow();
  ok('accountRow: déjà connecté -> connectGoogle(true) silencieux', cgArg===true);
  drive.ready=false; accountRow();
  ok('accountRow: non connecté -> connexion manuelle (consentement, action du parent en zone PIN)', cgArg==='manuel');
  connectGoogle=origCG; tokenClient=null; S.needReconnect=false; drive.ready=false;
  // 23. garde reconnexion posée AVANT tout await dans connectGoogle (jamais 2 requêtes GIS en parallèle -> jamais de sélecteur de compte x2 au démarrage)
  ok('connectGoogle: reconnecting=true posé avant await loadGis', /if\(silent\)\{\s*if\(reconnecting\) return; reconnecting=true;/.test(__html));
  ok('goHome: reconnexion silencieuse si Drive non prêt', __html.indexOf('if(!drive.ready) connectGoogle(true);')!==-1);
  ok('checkVersion préserve le cache des covers', __html.indexOf('if(k===COVER_CACHE) continue;')!==-1);
  ok('handleToken attend persistCovers avant le rendu (pas de course cache vs tuile)', /try\{\s*await persistCovers\(\);/.test(__html));
  ok('SW: le purge activate préserve le cache des covers', (__sw||'').indexOf('histoires-covers')!==-1);
  ok('compte : email lu via drive about?fields=user (aucun nouveau scope OAuth, pas de re-consentement)', __html.indexOf('/drive/v3/about?fields=user')!==-1);
  ok('apiList : le 404 du dossier appdata est toléré (liste vide)', /async apiList\(path\)/.test(__html) && (__html.match(/apiList\(/g)||[]).length>=5);
  // 24. covers persistés en CacheStorage et restaurés au chargement (bonnes images dès le 1er affichage, même Drive coupé)
  const fakeStore={};
  window.caches={ open: async()=>({ match: async(k)=> fakeStore[k]? { text: async()=>fakeStore[k] } : null, put: async(k,v)=>{ fakeStore[k]= await v.text(); } }) };
  const origSeries2=S.series;
  S.series=[{id:'s1', titre:'T', categorie:'aventure', coverUrl:'data:image/png;base64,AA', saisons:[{num:1, dir:'d1', coverUrl:'data:image/png;base64,BB'}], episodes:[{id:'e1', coverUrl:'data:image/png;base64,CC'}]}];
  await persistCovers();
  ok('persistCovers: covers série/saison/épisode stockées en CacheStorage', !!(fakeStore['cover/serie:s1']==='data:image/png;base64,AA' && fakeStore['cover/saison:s1:d1']==='data:image/png;base64,BB' && fakeStore['cover/ep:e1']==='data:image/png;base64,CC'));
  S.series[0].coverUrl=null; S.series[0].saisons[0].coverUrl=null; S.series[0].episodes[0].coverUrl=null;
  const ch2 = await restoreCovers();
  ok('restoreCovers: covers restaurées depuis CacheStorage', ch2===true && S.series[0].coverUrl==='data:image/png;base64,AA' && S.series[0].saisons[0].coverUrl==='data:image/png;base64,BB' && S.series[0].episodes[0].coverUrl==='data:image/png;base64,CC');
  delete window.caches; S.series=origSeries2;
  // 25. lecture WebAudio : mp3 VBR sans Xing -> durée exacte via decodeAudioData, fin exacte via source.onended, seek par relance à l'offset
  {
    const starts = [];
    class FakeSrc { constructor(){ this.buffer=null; this.onended=null; } connect(){} start(w, off){ starts.push(off||0); } stop(){} }
    class FakeAC { constructor(){ this.state='running'; this.currentTime=0; this.destination={}; } resume(){ return Promise.resolve(); } createBufferSource(){ return new FakeSrc(); } decodeAudioData(ab, ok){ ok({ duration: 40 }); } }
    window.AudioContext = FakeAC;
    const realFetch = window.fetch;
    window.fetch = () => Promise.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
    drive.ready = true;
    drive.mediaUrl = async id => 'blob:wa-' + id;
    const epW = { id:'ep-w', type:'interactif', start:'s1', nodes:{ s1:{ texte:'Nœud wa, que choisis-tu ?', audioFileId:'W1', choix:[{label:'A',to:'f1'},{label:'B',to:'f2'}] }, f1:{ texte:'FIN A', choix:[] }, f2:{ texte:'FIN B', choix:[] } } };
    const sW = { id:'s-w', titre:'W', categorie:'bricolo', age:4, interactif:true, gradient:['#111','#222'], episodes:[epW] };
    S.interMode = 'upfront';
    openInter(sW, epW);
    q('[data-testid="inter-play"]').click(); // démarre la sélection au début
    ok('WA setup: carrousel des 2 choix AVANT la lecture (aucun start)', qa('#carrousel .chitem').length===2 && starts.length===0);
    qa('#carrousel .chitem')[0].click(); // choix A -> f1 (FIN) : sélection terminée, lecture du chemin [s1, f1]
    await sleep(30);
    ok('WA: lecture lancée via AudioBufferSourceNode (start à 0), pas via <audio>', starts.length===1 && starts[0]===0 && !String(audio.src||'').includes('blob:wa'));
    ok('WA: durée exacte du buffer affichée (ittot 00:40, max 40)', q('#ittot').textContent==='00:40' && +q('#ibar').max===40);
    interMode='wall'; interTickFn();
    ok('WA: tick -> mode audio, itcur = waPos (00:00)', interMode==='audio' && q('#itcur').textContent==='00:00');
    seekInter(12);
    ok('WA: seek 12 -> source relancée à 12 (offset), itcur 00:12', starts.length===2 && starts[1]===12 && q('#itcur').textContent==='00:12');
    if(audio.onended) audio.onended(); // un onended parasite de <audio> ne doit rien déclencher en mode WA
    ok('WA: onended de <audio> ignoré (pas d\'avance prématurée)', !q('#carrousel') && interState.node==='s1');
    waSrc.onended(); // fin réelle du buffer de s1
    ok('WA: fin du buffer -> enchaînement auto sur f1 (chemin choisi), pas de carrousel', interState.node==='f1' && !q('#carrousel'));
    closeInter();
    ok('WA: closeInter arrête la source et libère le buffer', waActive===false && waSrc===null && waBuf===null && waDone===null);
    window.fetch = realFetch; delete window.AudioContext;
    drive.ready = false;
  }
  // 26. sans AudioContext (ou décodage refusé) : repli sur <audio> (couverture du chemin playAudioHtml)
  {
    const realFetch = window.fetch;
    window.fetch = () => Promise.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }); // fetch ok mais pas d'AudioContext -> repli
    let doneCalled = 0;
    playAudioSrc('blob:x', 'repli', () => { doneCalled++; }, null, null);
    await sleep(30);
    ok('repli: sans AudioContext, <audio> utilisé (src posé, onended câblé)', String(audio.src).indexOf('blob:x')===0 && typeof audio.onended==='function');
    audio.onended();
    ok('repli: onended de <audio> déclenche done', doneCalled===1);
    audio.removeAttribute('src'); audio.onended=null; audio.onerror=null;
    window.fetch = realFetch;
  }
  // 27. WebAudio pendant la LECTURE du chemin choisi : fin de nœud -> enchaînement auto, seek arrière relance à l'offset, pause mémorise
  {
    const starts=[];
    class FakeSrc{ constructor(){ this.onended=null; } connect(){} start(w,off){ starts.push(off||0); } stop(){} }
    class FakeAC{ constructor(){ this.state='running'; this.currentTime=0; this.destination={}; } resume(){ return Promise.resolve(); } createBufferSource(){ return new FakeSrc(); } decodeAudioData(ab,ok){ ok({ duration:40 }); } }
    window.AudioContext=FakeAC; waCtx=null; // contexte neuf : starts local à cette section
    const realFetch=window.fetch;
    window.fetch=()=>Promise.resolve({ ok:true, arrayBuffer: async()=>new ArrayBuffer(8) });
    drive.ready=true; drive.mediaUrl=async id=>'blob:wa-'+id;
    const epR={ id:'ep-r', type:'interactif', start:'s1', nodes:{ s1:{ texte:'Nœud r, que choisis-tu ?', audioFileId:'R1', choix:[{label:'A',to:'f1'},{label:'B',to:'f2'}] }, f1:{ texte:'FIN A', audioFileId:'R2', choix:[] }, f2:{ texte:'FIN B', choix:[] } } };
    const sR={ id:'s-r', titre:'R', categorie:'bricolo', age:4, interactif:true, gradient:['#111','#222'], episodes:[epR] };
    S.interMode = 'upfront';
    openInter(sR, epR);
    q('[data-testid="inter-play"]').click(); // démarre la sélection au début
    qa('#carrousel .chitem')[0].click(); // choix A -> f1 (FIN) : lecture du chemin [s1, f1] (icône 0 centrée dans le shim)
    await sleep(30);
    ok('WA lecture: s1 lancé via WebAudio (start 0)', starts.length===1 && starts[0]===0 && interState.node==='s1');
    waSrc.onended(); // fin du buffer de s1
    ok('WA lecture: fin du buffer -> enchaînement auto sur f1 (chemin choisi), pas de carrousel', interState.node==='f1' && !q('#carrousel') && interState.ep.nodes.s1._ended===true);
    const nStarts=starts.length;
    seekInter(10); // retour arrière pendant la lecture de f1
    ok('WA lecture: seek arrière -> source relancée à 10, nœud courant inchangé', starts.length===nStarts+1 && starts[starts.length-1]===10 && interState.node==='f1' && !q('#carrousel'));
    ok('WA lecture: barre (ittot 00:40, itcur 00:10, tick actif)', q('#ittot').textContent==='00:40' && q('#itcur').textContent==='00:10' && interTick!=null);
    // pause + seek : offset mémorisé sans relancer la lecture, la reprise part de là
    q('[data-testid="inter-play"]').click(); // pause
    const nS2=starts.length;
    seekInter(5); // seek en pause
    ok('WA pause: seek en pause mémorise l\'offset sans relancer (pas de nouveau start)', waOff===5 && starts.length===nS2);
    q('[data-testid="inter-play"]').click(); // reprise
    ok('WA pause: reprise part de l\'offset 5', starts[starts.length-1]===5 && interPlaying===true);
    closeInter();
    window.fetch=realFetch; delete window.AudioContext; drive.ready=false;
  }
  // 28. repli <audio> (pas d'AudioContext) pendant la lecture : fin du mp3 -> enchaînement auto, seek -> currentTime
  {
    drive.ready=true; drive.mediaUrl=async id=>'blob:fake-'+id;
    const epF={ id:'ep-f', type:'interactif', start:'s1', nodes:{ s1:{ texte:'Nœud f, que choisis-tu ?', audioFileId:'F9', choix:[{label:'A',to:'f1'},{label:'B',to:'f2'}] }, f1:{ texte:'FIN A', choix:[] }, f2:{ texte:'FIN B', choix:[] } } };
    const sF={ id:'s-f', titre:'F', categorie:'bricolo', age:4, interactif:true, gradient:['#111','#222'], episodes:[epF] };
    S.interMode = 'upfront';
    openInter(sF, epF);
    q('[data-testid="inter-play"]').click(); // démarre la sélection au début
    qa('#carrousel .chitem')[0].click(); // choix A -> f1 (FIN) : lecture du chemin [s1, f1]
    await sleep(30);
    audio.duration=30; if(audio.onloadedmetadata) audio.onloadedmetadata();
    audio.currentTime=30; audio.onended(); // fin du mp3 de s1
    ok('repli: fin <audio> -> enchaînement auto sur f1, pas de carrousel', interState.node==='f1' && !q('#carrousel') && interState.ep.nodes.s1._ended===true);
    seekInter(7);
    ok('repli: seek -> currentTime=7, nœud courant inchangé, pas de carrousel', audio.currentTime===7 && interState.node==='f1' && !q('#carrousel'));
    closeInter();
    audio.removeAttribute('src'); audio.onended=null; audio.onerror=null; audio.duration=0;
    drive.ready=false;
  }

  // 25. correctifs 1.2.35 : appdata lisible (spaces=appDataFolder), lastError remis à zéro après succès, compteur d'éléments ignorés, erreur cache covers remontée
  ok('appdata : spaces=appDataFolder sur les requêtes appdata (loadAppData, syncAppData x2, sonde diag)', (__html.match(/spaces=appDataFolder/g)||[]).length >= 4);
  ok('getJson accepte un paramètre spaces (lecture des fichiers de l\'appDataFolder)', /async getJson\(fileId, ?spaces\)/.test(__html));
  ok('loadAppData lit profiles/settings avec appDataFolder', __html.indexOf("getJson(pj.id,'appDataFolder')")>=0 && __html.indexOf("getJson(sj.id,'appDataFolder')")>=0);
  ok('loadSeries compte les éléments ignorés (lastIgnored + lastIgnoredFirst)', __html.indexOf('this.lastIgnored=ignored')>=0 && (__html.match(/ignFirst\.push/g)||[]).length>=2);
  ok('handleToken : lastError effacé après chargement réussi (sauf panne appdata de la session)', __html.indexOf("indexOf('loadAppData:')!==0) S.lastError=null")>=0);
  ok('handleToken : éléments ignorés -> lastError loadSeries signalé', __html.indexOf("S.lastError='loadSeries: '+drive.lastIgnored")>=0);
  ok('cachePut remonte son erreur dans coverCacheErr', __html.indexOf('coverCacheErr=String')>=0);
  ok('diag affiche cover cache err', __html.indexOf('cover cache err :')>=0);
  {
    const ral=drive.loadAppData, rls=drive.loadSeries, rsy=drive.syncAppData;
    drive.loadAppData=async()=>{}; drive.syncAppData=async()=>{};
    drive.loadSeries=async()=>{ drive.lastIgnored=0; drive.lastIgnoredFirst=[]; return [{ id:'s-ok2', titre:'Série OK2', categorie:'aventure', age:2, episodes:[] }]; };
    S.lastError='vieille erreur bidon';
    const ht2=await handleToken({access_token:'tok-t2'}, true);
    ok('fonctionnel : handleToken réussi -> lastError remis à null', ht2===true && S.lastError===null);
    drive.loadSeries=async()=>{ drive.lastIgnored=2; drive.lastIgnoredFirst=['ep-09: Drive 500']; return [{ id:'s-ok3', titre:'Série OK3', categorie:'aventure', age:2, episodes:[] }]; };
    const ht3=await handleToken({access_token:'tok-t3'}, true);
    ok('fonctionnel : 2 éléments ignorés -> lastError « loadSeries: 2 … »', ht3===true && String(S.lastError||'').indexOf('loadSeries: 2')===0);
    drive.loadAppData=ral; drive.loadSeries=rls; drive.syncAppData=rsy; drive.lastIgnored=0; drive.lastIgnoredFirst=[];
    S.lastError=null; S.series=DEMO_SERIES; save(); renderCats(); renderCars(); drive.ready=false;
  }
  // 29. production : mediaUrl renvoie une data: URL et fetch(data:) est refusé par Chrome -> waLoad décode le base64 directement
  {
    const starts=[];
    class FakeSrc{ constructor(){ this.onended=null; } connect(){} start(w,off){ starts.push(off||0); } stop(){} }
    class FakeAC{ constructor(){ this.state='running'; this.currentTime=0; this.destination={}; } resume(){ return Promise.resolve(); } createBufferSource(){ return new FakeSrc(); } decodeAudioData(ab,ok){ ok({ duration:40, _len: ab.byteLength }); } }
    window.AudioContext=FakeAC; waCtx=null;
    const realFetch=window.fetch;
    window.fetch=(u)=>{ if(String(u).indexOf('data:')===0) return Promise.reject(new Error('data: non fetchable (Chrome)')); return Promise.resolve({ ok:true, arrayBuffer: async()=>new ArrayBuffer(8) }); };
    drive.ready=true;
    drive.mediaUrl=async id=>'data:audio/mpeg;base64,'+btoa('FAKEMP3FAKEMP3FAKEMP3');
    const epD={ id:'ep-d', type:'interactif', start:'s1', nodes:{ s1:{ texte:'Nœud data, que choisis-tu ?', audioFileId:'D1', choix:[{label:'A',to:'f1'},{label:'B',to:'f2'}] }, f1:{ texte:'FIN A', choix:[] }, f2:{ texte:'FIN B', choix:[] } } };
    const sD={ id:'s-d', titre:'D', categorie:'bricolo', age:4, interactif:true, gradient:['#111','#222'], episodes:[epD] };
    S.interMode = 'upfront';
    openInter(sD, epD);
    q('[data-testid="inter-play"]').click(); // démarre la sélection au début
    qa('#carrousel .chitem')[0].click(); // choix A -> f1 (FIN) : lecture du chemin [s1, f1]
    await sleep(30);
    ok('data: WA: décodé sans fetch (start à 0), pas de repli <audio>', starts.length===1 && starts[0]===0 && String(audio.src||'').indexOf('data:')!==0);
    ok('data: WA: durée exacte du buffer (ittot 00:40)', q('#ittot').textContent==='00:40' && +q('#ibar').max===40);
    waSrc.onended();
    ok('data: WA: fin exacte du buffer -> enchaînement auto sur f1 (pas de fin coupée, pas de carrousel)', interState.node==='f1' && !q('#carrousel'));
    closeInter();
    window.fetch=realFetch; delete window.AudioContext; drive.ready=false;
  }
  // 30. correctifs 1.2.37 : durée mp3 parsée (VBR sans Xing), fin <audio> protégée contre les fins prématurées, images de choix résolues depuis Drive
  {
    // mp3Dur : mp3 MPEG2 synthétique (64 kbps, 22050 Hz, 100 frames de 208 octets) -> 100*576/22050 ~ 2,612 s
    const fr=208, nF=100; const buf=new ArrayBuffer(4+fr*nF); const v=new Uint8Array(buf);
    for(let i=0;i<nF;i++){ const o=4+i*fr; v[o]=0xFF; v[o+1]=0xF3; v[o+2]=0x80; v[o+3]=0x00; } // bri=8 -> 64 kbps, frame = 208 o
    const dExp=nF*576/22050;
    const dGot=mp3Dur(buf);
    ok('mp3Dur: 100 frames MPEG2 64k/22050 -> ~2,612 s', Math.abs(dGot-dExp)<0.01);
    ok('mp3Dur: buffer sans frames valides -> 0', mp3Dur(new ArrayBuffer(50))===0);
    // waLoad data: avec décodage KO -> {buf:null, fileDur parsée} (repli <audio> avec la bonne durée)
    class FakeACKO{ constructor(){ this.state='running'; this.currentTime=0; this.destination={}; } resume(){ return Promise.resolve(); } createBufferSource(){ return {connect(){},start(){},stop(){},onended:null}; } decodeAudioData(ab,ok,err){ err(new Error('decode KO')); } }
    window.AudioContext=FakeACKO; waCtx=null;
    const b64=btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(buf))));
    const r=await waLoad('data:audio/mpeg;base64,'+b64);
    ok('waLoad data: + decode KO -> buf null, fileDur parsée ~2,612 s', r.buf===null && Math.abs(r.fileDur-dExp)<0.01);
    delete window.AudioContext; waCtx=null;
    // playAudioHtml : fin prématurée protégée (relance), vraie fin acceptée (done une fois), mediaDur posée depuis fileDur
    let doneN=0; const done=()=>{ doneN++; };
    mediaDur=0; audio.removeAttribute('src'); audio.onended=null; audio.onerror=null; audio.onloadedmetadata=null; audio.readyState=4; audio.ended=false; audio.duration=0; audio.currentTime=0;
    let plays=0; const realPlay=audio.play.bind(audio); audio.play=()=>{ plays++; return Promise.resolve(); };
    playAudioHtml('data:audio/mpeg;base64,AAAA', 'texte repli', done, null, null, 2.6122);
    ok('playAudioHtml: mediaDur posée depuis fileDur (2,6122 s)', mediaDur===2.6122);
    audio.currentTime=1.0; audio.onended();
    ok('playAudioHtml: onended prématuré (1,0 s < 2,01 s) -> pas de done, relecture relancée', doneN===0 && plays===2);
    audio.currentTime=2.55; audio.onended();
    ok('playAudioHtml: onended à la vraie fin (2,55 s) -> done appelé une seule fois', doneN===1);
    audio.play=realPlay; mediaDur=0; audio.removeAttribute('src'); audio.onended=null; audio.onerror=null; audio.onloadedmetadata=null;
    // icSrc / _choixUrl : image de choix résolue à la volée depuis le dossier Drive "choix" (épisode, sinon saison)
    ok('icSrc: icDrive prioritaire sur le chemin relatif', icSrc({ic:'choix/foret.jpg', icDrive:'data:image/jpeg;base64,QQ'})==='data:image/jpeg;base64,QQ');
    const rl=drive.listChildren, rg=drive.getJson, rm=drive.mediaUrl;
    drive.listChildren=async id=> id==='EP'? [{name:'meta.json',id:'M'},{name:'audio',id:'AU',mimeType:'application/vnd.google-apps.folder'}] : id==='AU'? [] : id==='SAISON'? [{name:'choix',id:'CH',mimeType:'application/vnd.google-apps.folder'}] : id==='CH'? [{name:'foret.jpg',id:'F1'},{name:'mare.jpg',id:'F2'}] : [];
    drive.getJson=async()=>({ titre:'Ep T', type:'interactif', start:'s1', nodes:{ s1:{ texte:'x', audio:'audio/a.mp3', choix:[{label:'Forêt', ic:'choix/foret.jpg', to:'f'}] }, f:{ texte:'FIN', choix:[] } } });
    drive.mediaUrl=async id=> 'data:image/jpeg;base64,ID'+id;
    const meta=await drive.loadEpisode({id:'EP',name:'ep-99'}, 'SAISON');
    ok('loadEpisode: résolveur _choixUrl branché via le dossier choix de la SAISON (pas de dossier choix dans l\'épisode)', typeof meta._choixUrl==='function');
    const u1=await meta._choixUrl('choix/foret.jpg');
    ok('_choixUrl: foret.jpg -> mediaUrl(F1), mis en cache, inconnu -> null', u1==='data:image/jpeg;base64,IDF1' && (await meta._choixUrl('choix/foret.jpg'))===u1 && (await meta._choixUrl('choix/inconnu.jpg'))===null);
    drive.listChildren=rl; drive.getJson=rg; drive.mediaUrl=rm;
  }
  return R;
})();
