export type Language = 'fr' | 'ar' | 'en';

export interface Translations {
  dgiTitle: string;
  subtitle: string;
  ministry: string;
  navDg: string;
  navMap: string;
  navAgent: string;
  navAdmin: string;
  navActivity: string;
  navMessages: string;
  logout: string;
  nationalScope: string;
  period: string;
  dri: string;
  diw: string;
  structureType: string;
  reset: string;
  exportCsv: string;
  exportJson: string;
  exportExcel: string;
  exportPdf: string;
  printReport: string;
  printPreviewTitle: string;
  printSandboxNotice: string;
  downloadPrintableReport: string;
  tryBrowserPrint: string;
  closeModal: string;
  popFiscal: string;
  pm: string;
  pp: string;
  telDecl: string;
  telPaie: string;
  transformation: string;
  realVsForfait: string;
  activeStructures: string;
  realPop: string;
  forfaitPop: string;
  realDecl: string;
  forfaitDecl: string;
  monthlyTrend: string;
  hierarchicalAnalysis: string;
  searchWilaya: string;
  zoomNational: string;
  zoomNorth: string;
  zoomCentre: string;
  previewHover: string;
  selectedWilaya: string;
  cdiLabel: string;
  cpiLabel: string;
  sviRecetteLabel: string;
  sviInspectionLabel: string;
  saveData: string;
  importFile: string;
  dgTitle: string;
  dgSubtitle: string;
  mapTitle: string;
  mapSubtitle: string;
  agentTitle: string;
  agentSubtitle: string;
  adminTitle: string;
  adminSubtitle: string;
  allDris: string;
  allDiws: string;
  allStructures: string;
  allPeriods: string;
  latestPeriod: string;
  previous: string;
  next: string;
  actions: string;
  status: string;
  active: string;
  inactive: string;
  observations: string;
  searchPlaceholder: string;
  loading: string;
  unauthorized: string;
  loginTitle: string;
  signIn: string;
  emailLabel: string;
  passwordLabel: string;
  entityStructure: string;
  popFiscalShort: string;
  popPmPp: string;
  declRate: string;
  paieRate: string;
  byDri: string;
  byDiw: string;
  byUnit: string;
  noDeclarationsMatch: string;
  linesCount: string;
  ratePm: string;
  ratePp: string;
  drilldownSubtitle: string;
  structuresCount: string;
  chartCatTitle: string;
  chartCatSubtitle: string;
  chartStructTitle: string;
  chartStructSubtitle: string;
  chartTerritorialTitle: string;
  chartTerritorialVolumesSub: string;
  chartTerritorialRatesSub: string;
  chartSegmentTitle: string;
  chartSegmentSubtitle: string;
  chartMonthlyTitle: string;
  chartMonthlySubtitle: string;
  volumes: string;
  rates: string;
  rateDecl: string;
  ratePaie: string;
  popReelShort: string;
  popForfaitShort: string;
  declReelShort: string;
  declForfaitShort: string;
  pmReel: string;
  pmForfait: string;
  ppReel: string;
  ppForfait: string;
  pmReelFull: string;
  pmForfaitFull: string;
  ppReelFull: string;
  ppForfaitFull: string;
  headcount: string;
  share: string;
  total: string;
  displayedEntities: string;
  noDataForFilter: string;
  noStructureForFilter: string;
  noTerritorialData: string;
  noMonthlyData: string;
  cdiOnly: string;
  cpiOnly: string;
  sviAll: string;
  sviRecetteOnly: string;
  sviInspectionOnly: string;
  published: string;
  draft: string;

  // Map & Territory
  mapNational58: string;
  mapInstructions: string;
  mapDeclRate: string;
  mapPaieRate: string;
  mapPop: string;
  zoomReset: string;
  activeScope: string;
  retainedDeclarations: string;
  ratePmPp: string;
  structureDetail: string;
  declarationsForPeriod: string;
  diwDri: string;
  noStructureType: string;
  territorialPreview: string;
  territorialPreviewHelp: string;
  nationalStructures: string;
  taxVolume: string;
  adoptionRate: string;
  scaleLow: string;
  scaleModerate: string;
  scaleMedium: string;
  scaleHigh: string;
  scaleVeryHigh: string;
  mappedWilayasCount: string;
  clearTerritory: string;
  diwListHeader: string;
  activeScopeNational: string;
  activeScopeDri: string;
  clickWilayaHint: string;
  noWilayaFound: string;
  wilayaLabel: string;
  pageLabel: string;
  mapAriaLabel: string;
  popColon: string;
  declColon: string;
  paieColon: string;
  popShortColon: string;

  // Saisie Statistique (Agent Data Entry)
  declarationPeriod: string;
  noDiwAvailable: string;
  noStructureAvailable: string;
  recordedRealtime: string;
  newEntryForPeriod: string;
  entryMatrixTitle: string;
  entryMatrixSubtitle: string;
  fiscalIndicator: string;
  rowPopFiscal: string;
  subPopFiscal: string;
  rowTelDecl: string;
  subTelDecl: string;
  rowTelPaie: string;
  subTelPaie: string;
  observationsOptional: string;
  observationsPlaceholder: string;
  saving: string;
  historyTitle: string;
  historySubtitle: string;
  noSubmissions: string;
  warnDeclPmReel: string;
  warnDeclPmForfait: string;
  warnDeclPpReel: string;
  warnDeclPpForfait: string;
  warnPaieExceeds: string;

  // Administration & Rôles
  structuresTab: string;
  usersTab: string;
  auditTab: string;
  datasourceTab: string;
  seedNational: string;
  seeding: string;
  sviTotal: string;
  newDri: string;
  addDri: string;
  newDiw: string;
  addDiw: string;
  newStructure: string;
  addStructure: string;
  directoryTitle: string;
  searchStructPlaceholder: string;
  allTypes: string;
  deleteStructure: string;
  noStructureMatch: string;
  createUserTitle: string;
  fullName: string;
  emailPlaceholder: string;
  passwordPlaceholder: string;
  allDrisNational: string;
  allDiwsOfDri: string;
  allUnitsOfDiw: string;
  createAccountBtn: string;
  creating: string;
  rbacTitle: string;
  rbacSubtitle: string;
  userCol: string;
  roleCol: string;
  territoryCol: string;
  editRole: string;
  cancel: string;
  auditTitle: string;
  auditSubtitle: string;
  timestamp: string;
  actor: string;
  actionCol: string;
  detailCol: string;
  noAuditLogs: string;
  justNow: string;
  codeCol: string;
  typeCol: string;
  regionLabel: string;

  // Import Modal
  importModalTitle: string;
  importModalSubtitle: string;
  tabFile: string;
  tabTemplate: string;
  dropFileHelp: string;
  chooseFile: string;
  sampleFormatDesc: string;
  batchImportBtn: string;
  applyFormBtn: string;
  close: string;
}

export const DICTIONARIES: Record<Language, Translations> = {
  fr: {
    dgiTitle: 'DGI Algérie',
    subtitle: 'Statistiques Fiscales',
    ministry: 'République Algérienne Démocratique et Populaire · Ministère des Finances',
    navDg: 'Tableau de bord DG',
    navMap: 'Carte 58 Wilayas',
    navAgent: 'Saisie Statistique',
    navAdmin: 'Administration & Rôles',
    navActivity: 'Journal d’Activité',
    navMessages: 'Messagerie Interne',
    logout: 'Déconnexion',
    nationalScope: 'Périmètre National',
    period: 'Période fiscale',
    dri: 'Direction Régionale (DRI)',
    diw: 'Direction de Wilaya (DIW)',
    structureType: 'Type de structure',
    reset: 'Réinitialiser',
    exportCsv: 'Exporter CSV',
    exportJson: 'Exporter JSON',
    exportExcel: 'Exporter Excel (.xlsx)',
    exportPdf: 'Exporter PDF',
    printReport: 'Imprimer Rapport',
    printPreviewTitle: 'Aperçu & Export PDF du Rapport DGI',
    printSandboxNotice: 'Le navigateur bloque l’impression directe dans cette fenêtre intégrée. Cliquez sur « Télécharger en PDF (.pdf) » pour générer immédiatement le rapport officiel au format PDF.',
    downloadPrintableReport: 'Télécharger en PDF (.pdf)',
    tryBrowserPrint: 'Imprimer (Ctrl+P)',
    closeModal: 'Fermer',
    popFiscal: 'Population Fiscale',
    pm: 'Personnes Morales (PM)',
    pp: 'Personnes Physiques (PP)',
    telDecl: 'Télédéclarations',
    telPaie: 'Télépaiements',
    transformation: 'Transformation (Paie/Décl)',
    realVsForfait: 'Réel vs Forfaitaire',
    activeStructures: 'Structures Saisies (Temps réel)',
    realPop: 'Régime Réel (Pop.)',
    forfaitPop: 'Régime Forfaitaire (Pop.)',
    realDecl: 'Télédécl. Réel',
    forfaitDecl: 'Télédécl. Forfait',
    monthlyTrend: 'Évolution Mensuelle des Indicateurs',
    hierarchicalAnalysis: 'Analyse Hiérarchique Territoriale',
    searchWilaya: 'Rechercher une wilaya...',
    zoomNational: '58 Wilayas',
    zoomNorth: 'Nord & Hauts-Plateaux',
    zoomCentre: 'Centre (Alger · Blida)',
    previewHover: 'Aperçu au survol · Cliquer pour filtrer',
    selectedWilaya: 'Wilaya sélectionnée',
    cdiLabel: 'CDI (Centres des Impôts)',
    cpiLabel: 'CPI (Centres de Proximité)',
    sviRecetteLabel: 'SVI · Recettes',
    sviInspectionLabel: 'SVI · Inspections',
    saveData: 'Enregistrer les données',
    importFile: 'Importer (Excel / CSV / JSON)',
    dgTitle: 'Tableau de bord exécutif & KPI nationaux',
    dgSubtitle: 'Consolidation temps réel par DRI, DIW et structures (CPI, CDI, SVI Recette & Inspection)',
    mapTitle: 'Cartographie Nationale · 58 Wilayas',
    mapSubtitle: 'Exploration géographique interactive des indicateurs fiscaux par wilaya, DIW et structures',
    agentTitle: 'Saisie des Statistiques Fiscales',
    agentSubtitle: 'Saisissez les effectifs par structure (CPI, CDI, SVI Recette / Inspection), nature juridique (PM / PP) et régime (Réel / Forfaitaire).',
    adminTitle: 'Administration Centrale & RBAC',
    adminSubtitle: 'Gestion du maillage territorial (DRI, DIW, CPI, CDI, SVI), des habilitations utilisateurs et du journal d’audit.',
    allDris: 'Toutes les DRI',
    allDiws: 'Toutes les DIW',
    allStructures: 'Toutes les structures',
    allPeriods: 'Toutes les périodes',
    latestPeriod: 'Dernière',
    previous: 'Précédent',
    next: 'Suivant',
    actions: 'Actions',
    status: 'Statut',
    active: 'Actif',
    inactive: 'Inactif',
    observations: 'Observations',
    searchPlaceholder: 'Rechercher...',
    loading: 'Chargement en cours...',
    unauthorized: 'Compte en attente d’habilitation',
    loginTitle: 'Connexion au portail',
    signIn: 'Se connecter',
    emailLabel: 'Identifiant / E-mail',
    passwordLabel: 'Mot de passe',
    entityStructure: 'Entité / Structure',
    popFiscalShort: 'Pop. Fiscale',
    popPmPp: 'Pop. PM / PP',
    declRate: 'Taux Décl.',
    paieRate: 'Taux Paie.',
    byDri: 'Par DRI',
    byDiw: 'Par DIW',
    byUnit: 'Par Structure',
    noDeclarationsMatch: 'Aucune déclaration ne correspond aux critères sélectionnés.',
    linesCount: 'lignes',
    ratePm: 'Taux PM',
    ratePp: 'Taux PP',
    drilldownSubtitle: 'Cliquez sur une DRI ou DIW pour descendre au niveau des structures (CPI, CDI, SVI)',
    structuresCount: 'structures',
    chartCatTitle: 'Comparatif par Catégorie & Régime Fiscal',
    chartCatSubtitle: 'Population Fiscale, Télédéclarations et Télépaiements (PM / PP · Réel / Forfaitaire)',
    chartStructTitle: 'Répartition par Type de Structure',
    chartStructSubtitle: 'CDI · CPI · SVI Recettes · SVI Inspections',
    chartTerritorialTitle: 'Comparatif Territorial',
    chartTerritorialVolumesSub: 'Volumes consolidés : Population, Télédéclarations et Télépaiements',
    chartTerritorialRatesSub: 'Taux d’adhésion : Télédéclaration (%) vs Télépaiement (%)',
    chartSegmentTitle: 'Répartition PM / PP & Régimes',
    chartSegmentSubtitle: 'Part des Personnes Morales & Physiques',
    chartMonthlyTitle: 'Évolution Mensuelle des Indicateurs',
    chartMonthlySubtitle: 'Suivi chronologique sur le périmètre territorial et structurel actif',
    volumes: 'Volumes',
    rates: 'Taux (%)',
    rateDecl: 'Taux Télédéclaration',
    ratePaie: 'Taux Télépaiement',
    popReelShort: 'Pop. Régime Réel',
    popForfaitShort: 'Pop. Forfaitaire',
    declReelShort: 'Télédécl. Réel',
    declForfaitShort: 'Télédécl. Forfait',
    pmReel: 'PM · Réel',
    pmForfait: 'PM · Forfait',
    ppReel: 'PP · Réel',
    ppForfait: 'PP · Forfait (IFU)',
    pmReelFull: 'Personne Morale · Régime Réel',
    pmForfaitFull: 'Personne Morale · Régime Forfaitaire',
    ppReelFull: 'Personne Physique · Régime Réel',
    ppForfaitFull: 'Personne Physique · Régime Forfaitaire (IFU)',
    headcount: 'Effectif :',
    share: 'Part :',
    total: 'Total',
    displayedEntities: 'Entités affichées :',
    noDataForFilter: 'Aucune donnée fiscale disponible pour le périmètre sélectionné.',
    noStructureForFilter: 'Aucune structure active pour ce filtre.',
    noTerritorialData: 'Aucune entité territoriale à comparer pour ce filtre.',
    noMonthlyData: 'Aucune donnée mensuelle disponible pour ce filtre.',
    cdiOnly: 'CDI uniquement',
    cpiOnly: 'CPI uniquement',
    sviAll: 'SVI (Recettes + Inspections)',
    sviRecetteOnly: 'SVI · Recette uniquement',
    sviInspectionOnly: 'SVI · Inspection uniquement',
    published: 'Publié',
    draft: 'Brouillon',

    mapNational58: 'Cartographie Nationale des 58 Wilayas',
    mapInstructions: 'Survolez une wilaya pour afficher son aperçu et ses structures (CDI, CPI, SVI) au-dessus de la carte, ou cliquez pour filtrer',
    mapDeclRate: 'Taux Décl. %',
    mapPaieRate: 'Taux Paie. %',
    mapPop: 'Population',
    zoomReset: 'Vue Nationale',
    activeScope: 'Périmètre Actif',
    retainedDeclarations: 'Déclarations retenues',
    ratePmPp: 'Taux PM / PP',
    structureDetail: 'Détail des structures',
    declarationsForPeriod: 'déclaration(s) pour',
    diwDri: 'DIW / DRI',
    noStructureType: 'Aucune structure de ce type',
    territorialPreview: 'Aperçu territorial & structures :',
    territorialPreviewHelp: 'Déplacez le curseur sur une wilaya pour afficher ses indicateurs ainsi que ses CDI, CPI, SVI · Recettes et SVI · Inspections.',
    nationalStructures: 'structures nationales',
    taxVolume: 'Volume fiscal :',
    adoptionRate: 'Taux d’adhésion :',
    scaleLow: 'Faible',
    scaleModerate: 'Modéré',
    scaleMedium: 'Moyen',
    scaleHigh: 'Élevé',
    scaleVeryHigh: 'Très élevé',
    mappedWilayasCount: '58 / 58 wilayas cartographiées',
    clearTerritory: 'Effacer',
    diwListHeader: 'Direction(s) des Impôts de Wilaya',
    activeScopeNational: 'Périmètre actif : National (58 Wilayas · 61 DIW)',
    activeScopeDri: 'Périmètre actif :',
    clickWilayaHint: 'Cliquez sur une wilaya de la carte ou dans l’index ci-dessous pour filtrer ses données et ses structures.',
    noWilayaFound: 'Aucune wilaya trouvée.',
    wilayaLabel: 'Wilaya',
    pageLabel: 'Page',
    mapAriaLabel: "Carte interactive des 58 wilayas d'Algérie",
    popColon: 'Population :',
    declColon: 'Télédécl. :',
    paieColon: 'Télépaiement :',
    popShortColon: 'Pop :',

    // Saisie Statistique
    declarationPeriod: 'Période de déclaration',
    noDiwAvailable: 'Aucune DIW disponible',
    noStructureAvailable: 'Aucune structure disponible',
    recordedRealtime: 'Données enregistrées (temps réel)',
    newEntryForPeriod: 'Nouvelle saisie pour',
    entryMatrixTitle: 'Matrice de saisie fiscale',
    entryMatrixSubtitle: 'Nombre de contribuables / déclarations par catégorie et régime d’imposition',
    fiscalIndicator: 'Indicateur Fiscal',
    rowPopFiscal: '1. Population Fiscale',
    subPopFiscal: 'Contribuables recensés actifs',
    rowTelDecl: '2. Télédéclarations',
    subTelDecl: 'Déclarations transmises en ligne',
    rowTelPaie: '3. Télépaiements',
    subTelPaie: 'Paiements électroniques validés',
    observationsOptional: 'Observations / Notes de la structure (optionnel)',
    observationsPlaceholder: 'Précisions éventuelles sur les écarts, régularisations ou campagnes IFU...',
    saving: 'Enregistrement...',
    historyTitle: 'Historique des saisies dans votre périmètre',
    historySubtitle: 'Cliquez sur une ligne pour charger ou corriger la déclaration correspondante',
    noSubmissions: 'Aucune saisie enregistrée pour le moment.',
    warnDeclPmReel: 'Télédéclaration PM Réel dépasse la population PM Réel.',
    warnDeclPmForfait: 'Télédéclaration PM Forfaitaire dépasse la population PM Forfaitaire.',
    warnDeclPpReel: 'Télédéclaration PP Réel dépasse la population PP Réel.',
    warnDeclPpForfait: 'Télédéclaration PP Forfaitaire dépasse la population PP Forfaitaire.',
    warnPaieExceeds: 'Certains volumes de télépaiement dépassent la population fiscale déclarée.',

    // Admin
    structuresTab: 'Structures',
    usersTab: 'Utilisateurs',
    auditTab: 'Journal d’Audit',
    datasourceTab: 'Source de données',
    seedNational: 'Initialiser Référentiel National',
    seeding: 'Initialisation...',
    sviTotal: 'SVI (Total)',
    newDri: 'Nouvelle DRI',
    addDri: 'Ajouter DRI',
    newDiw: 'Nouvelle DIW',
    addDiw: 'Ajouter DIW',
    newStructure: 'Nouvelle Structure (CPI / CDI / SVI)',
    addStructure: 'Ajouter Structure',
    directoryTitle: 'Répertoire des Structures Opérationnelles',
    searchStructPlaceholder: 'Rechercher nom, code, SVI...',
    allTypes: 'Tous types',
    deleteStructure: 'Supprimer cette structure',
    noStructureMatch: 'Aucune structure ne correspond à votre recherche.',
    createUserTitle: 'Créer un compte utilisateur ou compte de test',
    fullName: 'Nom complet',
    emailPlaceholder: 'E-mail (ex : agent.oran@dgi-algerie.dz)',
    passwordPlaceholder: 'Mot de passe (min. 6 car.)',
    allDrisNational: 'Toutes DRI (National)',
    allDiwsOfDri: 'Toutes DIW de la DRI',
    allUnitsOfDiw: 'Toutes structures de la DIW',
    createAccountBtn: 'Créer et activer le compte',
    creating: 'Création...',
    rbacTitle: 'Habilitations & Rôles Utilisateurs',
    rbacSubtitle: 'Attribuez les rôles (Agent de Saisie, Directeur Général, Administrateur) et les périmètres territoriaux.',
    userCol: 'Utilisateur',
    roleCol: 'Rôle RBAC',
    territoryCol: 'Périmètre Territorial',
    editRole: 'Modifier rôle',
    cancel: 'Annuler',
    auditTitle: 'Journal d’Audit Immuable',
    auditSubtitle: 'Traçabilité horodatée des saisies, publications et modifications d’habilitations.',
    timestamp: 'Horodatage',
    actor: 'Acteur',
    actionCol: 'Action',
    detailCol: 'Détail',
    noAuditLogs: 'Aucun événement enregistré pour le moment.',
    justNow: 'À l’instant',
    codeCol: 'Code',
    typeCol: 'Type / Sous-type',
    regionLabel: 'Région',

    // Import modal
    importModalTitle: 'Importer des Déclarations Fiscales',
    importModalSubtitle: 'Importez un fichier Excel (.xlsx, .xls), CSV ou JSON conforme au format national de la DGI',
    tabFile: 'Fichier (Excel / CSV / JSON)',
    tabTemplate: 'Générer un Modèle',
    dropFileHelp: 'Glissez-déposez votre fichier ici, ou parcourez votre disque',
    chooseFile: 'Choisir un fichier',
    sampleFormatDesc: 'Modèle officiel téléchargeable pré-rempli avec les colonnes conformes',
    batchImportBtn: 'Importer et publier en masse',
    applyFormBtn: 'Charger dans le formulaire de saisie',
    close: 'Fermer',
  },
  ar: {
    dgiTitle: 'المديرية العامة للضرائب',
    subtitle: 'الإحصاءات الجبائية',
    ministry: 'الجمهورية الجزائرية الديمقراطية الشعبية · وزارة المالية',
    navDg: 'لوحة قيادة المدير العام',
    navMap: 'خريطة 58 ولاية',
    navAgent: 'إدخال البيانات الإحصائية',
    navAdmin: 'الإدارة والصلاحيات',
    navActivity: 'سجل النشاط',
    navMessages: 'المراسلة الداخلية',
    logout: 'تسجيل الخروج',
    nationalScope: 'النطاق الوطني',
    period: 'الفترة الجبائية',
    dri: 'المديرية الجهوية (DRI)',
    diw: 'مديرية الضرائب للولاية (DIW)',
    structureType: 'نوع الهيكل',
    reset: 'إعادة ضبط',
    exportCsv: 'تصدير CSV',
    exportJson: 'تصدير JSON',
    exportExcel: 'تصدير Excel (.xlsx)',
    exportPdf: 'تصدير PDF',
    printReport: 'طبع التقرير',
    printPreviewTitle: 'معاينة وتصدير تقرير المديرية العامة للضرائب PDF',
    printSandboxNotice: 'يمنع المتصفح الطباعة المباشرة داخل هذا الإطار المدمج. انقر على « تحميل بصيغة PDF » لتوليد التقرير الرسمي مباشرة بصيغة PDF.',
    downloadPrintableReport: 'تحميل بصيغة PDF (.pdf)',
    tryBrowserPrint: 'طباعة (Ctrl+P)',
    closeModal: 'إغلاق',
    popFiscal: 'المجتمع الضريبي',
    pm: 'الأشخاص المعنويون (PM)',
    pp: 'الأشخاص الطبيعيون (PP)',
    telDecl: 'التصريحات الإلكترونية',
    telPaie: 'الدفع الإلكتروني',
    transformation: 'معدل التحويل (دفع/تصريح)',
    realVsForfait: 'الحقيقي مقابل الجزافي',
    activeStructures: 'الهياكل المُدخلة (وقت حقيقي)',
    realPop: 'النظام الحقيقي',
    forfaitPop: 'النظام الجزافي',
    realDecl: 'تصريح حقيقي',
    forfaitDecl: 'تصريح جزافي',
    monthlyTrend: 'التطور الشهري للمؤشرات',
    hierarchicalAnalysis: 'التحليل الهرمي الإقليمي',
    searchWilaya: 'البحث عن ولاية...',
    zoomNational: '58 ولاية',
    zoomNorth: 'الشمال والهضاب العليا',
    zoomCentre: 'الوسط (الجزائر · البليدة)',
    previewHover: 'معاينة عند المرور · انقر للتصفية',
    selectedWilaya: 'الولاية المحددة',
    cdiLabel: 'مراكز الضرائب (CDI)',
    cpiLabel: 'مراكز الجوار الضريبي (CPI)',
    sviRecetteLabel: 'قباضات الضرائب',
    sviInspectionLabel: 'مفتشيات الضرائب',
    saveData: 'حفظ البيانات',
    importFile: 'استيراد (Excel / CSV / JSON)',
    dgTitle: 'لوحة القيادة التنفيذية والمؤشرات الوطنية',
    dgSubtitle: 'التوحيد في الوقت الحقيقي حسب المديريات الجهوية ومديريات الولاية والهياكل',
    mapTitle: 'الخريطة الوطنية · 58 ولاية',
    mapSubtitle: 'استكشاف جغرافي تفاعلي للمؤشرات الجبائية حسب الولاية ومديريات الضرائب والهياكل',
    agentTitle: 'إدخال البيانات الإحصائية الجبائية',
    agentSubtitle: 'أدخل الإحصائيات حسب الهيكل (مراكز الضرائب، الجوار، والقباضات)، الطبيعة القانونية والنظام الضريبي.',
    adminTitle: 'الإدارة المركزية والصلاحيات (RBAC)',
    adminSubtitle: 'إدارة الشبكة الإقليمية (المديريات الجهوية، الولائية، الهياكل)، وصلاحيات المستخدمين وسجل التدقيق.',
    allDris: 'كل المديريات الجهوية',
    allDiws: 'كل مديريات الولاية',
    allStructures: 'كل الهياكل',
    allPeriods: 'كل الفترات',
    latestPeriod: 'الأخيرة',
    previous: 'السابق',
    next: 'التالي',
    actions: 'الإجراءات',
    status: 'الحالة',
    active: 'نشط',
    inactive: 'غير نشط',
    observations: 'ملاحظات',
    searchPlaceholder: 'بحث...',
    loading: 'جاري التحميل...',
    unauthorized: 'الحساب في انتظار التفعيل',
    loginTitle: 'تسجيل الدخول إلى البوابة',
    signIn: 'تسجيل الدخول',
    emailLabel: 'اسم المستخدم / البريد الإلكتروني',
    passwordLabel: 'كلمة المرور',
    entityStructure: 'الكيان / الهيكل',
    popFiscalShort: 'المجتمع الضريبي',
    popPmPp: 'PM / PP',
    declRate: 'نسبة التصريح',
    paieRate: 'نسبة الدفع',
    byDri: 'حسب DRI',
    byDiw: 'حسب DIW',
    byUnit: 'حسب الهيكل',
    noDeclarationsMatch: 'لا توجد تصريحات تطابق المعايير المحددة.',
    linesCount: 'سطر',
    ratePm: 'نسبة الأشخاص المعنويين',
    ratePp: 'نسبة الأشخاص الطبيعيين',
    drilldownSubtitle: 'انقر على مديرية جهوية أو ولائية للانتقال إلى مستوى الهياكل (CPI, CDI, SVI)',
    structuresCount: 'هياكل',
    chartCatTitle: 'المقارنة حسب الفئة والنظام الجبائي',
    chartCatSubtitle: 'المجتمع الضريبي، التصريحات والدفع الإلكتروني (معنويون / طبيعيون · حقيقي / جزافي)',
    chartStructTitle: 'التوزيع حسب نوع الهيكل',
    chartStructSubtitle: 'مراكز الضرائب · الجوار الضريبي · قباضات · مفتشيات',
    chartTerritorialTitle: 'المقارنة الإقليمية',
    chartTerritorialVolumesSub: 'الأحجام المجمعة: المجتمع الضريبي، التصريحات والدفع الإلكتروني',
    chartTerritorialRatesSub: 'نسب الالتزام: التصريح الإلكتروني (%) مقابل الدفع الإلكتروني (%)',
    chartSegmentTitle: 'توزيع الأشخاص المعنويين / الطبيعيين والأنظمة',
    chartSegmentSubtitle: 'حصة الأشخاص المعنويين والطبيعيين',
    chartMonthlyTitle: 'التطور الشهري للمؤشرات',
    chartMonthlySubtitle: 'المتابعة الزمنية على النطاق الإقليمي والهيكلي النشط',
    volumes: 'الأحجام',
    rates: 'النسب (%)',
    rateDecl: 'نسبة التصريح الإلكتروني',
    ratePaie: 'نسبة الدفع الإلكتروني',
    popReelShort: 'النظام الحقيقي',
    popForfaitShort: 'النظام الجزافي',
    declReelShort: 'تصريح حقيقي',
    declForfaitShort: 'تصريح جزافي',
    pmReel: 'معنوي · حقيقي',
    pmForfait: 'معنوي · جزافي',
    ppReel: 'طبيعي · حقيقي',
    ppForfait: 'طبيعي · جزافي (IFU)',
    pmReelFull: 'شخص معنوي · النظام الحقيقي',
    pmForfaitFull: 'شخص معنوي · النظام الجزافي',
    ppReelFull: 'شخص طبيعي · النظام الحقيقي',
    ppForfaitFull: 'شخص طبيعي · النظام الجزافي (IFU)',
    headcount: 'العدد:',
    share: 'النسبة:',
    total: 'المجموع',
    displayedEntities: 'الهيئات المعروضة:',
    noDataForFilter: 'لا توجد بيانات جبائية متاحة للنطاق المحدد.',
    noStructureForFilter: 'لا يوجد هيكل نشط لهذا الفلتر.',
    noTerritorialData: 'لا توجد هيئة إقليمية للمقارنة لهذا الفلتر.',
    noMonthlyData: 'لا توجد بيانات شهرية متاحة لهذا الفلتر.',
    cdiOnly: 'مراكز الضرائب (CDI) فقط',
    cpiOnly: 'مراكز الجوار (CPI) فقط',
    sviAll: 'مكاتب الوعاء (قباضات + مفتشيات)',
    sviRecetteOnly: 'قباضات الضرائب فقط',
    sviInspectionOnly: 'مفتشيات الضرائب فقط',
    published: 'منشور',
    draft: 'مسودة',

    mapNational58: 'الخريطة الوطنية لـ 58 ولاية',
    mapInstructions: 'مرر المؤشر فوق ولاية لعرض مؤشراتها وهياكلها (مراكز الضرائب، الجوار، والقباضات) أعلى الخريطة، أو انقر للتصفية',
    mapDeclRate: 'نسبة التصريح %',
    mapPaieRate: 'نسبة الدفع %',
    mapPop: 'المجتمع الضريبي',
    zoomReset: 'العرض الوطني',
    activeScope: 'النطاق النشط',
    retainedDeclarations: 'التصريحات المحتسبة',
    ratePmPp: 'نسبة معنوي / طبيعي',
    structureDetail: 'تفاصيل الهياكل',
    declarationsForPeriod: 'تصريح(ات) لـ',
    diwDri: 'مديرية الولاية / المديرية الجهوية',
    noStructureType: 'لا يوجد هيكل من هذا النوع',
    territorialPreview: 'معاينة إقليمية وهيكلية:',
    territorialPreviewHelp: 'حرّك المؤشر على إحدى الولايات لعرض مؤشراتها بالإضافة إلى مراكز الضرائب (CDI)، مراكز الجوار (CPI)، وقباضات ومفتشيات الضرائب (SVI).',
    nationalStructures: 'هياكل وطنية',
    taxVolume: 'الحجم الجبائي:',
    adoptionRate: 'معدل الالتزام:',
    scaleLow: 'منخفض',
    scaleModerate: 'معتدل',
    scaleMedium: 'متوسط',
    scaleHigh: 'مرتفع',
    scaleVeryHigh: 'مرتفع جداً',
    mappedWilayasCount: '58 / 58 ولاية مدرجة بالخريطة',
    clearTerritory: 'إلغاء التحديد',
    diwListHeader: 'مديرية (مديريات) الضرائب للولاية',
    activeScopeNational: 'النطاق النشط: وطني (58 ولاية · 61 مديرية ولائية)',
    activeScopeDri: 'النطاق النشط:',
    clickWilayaHint: 'انقر على ولاية في الخريطة أو في الفهرس أدناه لتصفية بياناتها وهياكلها.',
    noWilayaFound: 'لم يتم العثور على أي ولاية.',
    wilayaLabel: 'ولاية',
    pageLabel: 'صفحة',
    mapAriaLabel: 'خريطة تفاعلية لـ 58 ولاية جزائرية',
    popColon: 'المجتمع الضريبي:',
    declColon: 'التصريح الإلكتروني:',
    paieColon: 'الدفع الإلكتروني:',
    popShortColon: 'المجتمع:',

    // Saisie Statistique
    declarationPeriod: 'فترة التصريح',
    noDiwAvailable: 'لا توجد مديرية ولائية متاحة',
    noStructureAvailable: 'لا يوجد هيكل متاح',
    recordedRealtime: 'بيانات محفوظة (تحديث فوري)',
    newEntryForPeriod: 'إدخال جديد لفترة',
    entryMatrixTitle: 'مصفوفة الإدخال الجبائي',
    entryMatrixSubtitle: 'عدد المكلفين بالضريبة والتصريحات حسب الفئة والنظام الجبائي',
    fiscalIndicator: 'المؤشر الجبائي',
    rowPopFiscal: '1. المجتمع الضريبي',
    subPopFiscal: 'المكلفون المحصون النشطون',
    rowTelDecl: '2. التصريحات الإلكترونية',
    subTelDecl: 'التصريحات المرسلة عبر المنصة',
    rowTelPaie: '3. الدفع الإلكتروني',
    subTelPaie: 'المدفوعات الإلكترونية المعتمدة',
    observationsOptional: 'ملاحظات وتوضيحات الهيكل (اختياري)',
    observationsPlaceholder: 'أي تفاصيل بخصوص الفروقات، التسويات أو حملات النظام الجزافي (IFU)...',
    saving: 'جاري الحفظ...',
    historyTitle: 'سجل الإدخالات في نطاق اختصاصكم',
    historySubtitle: 'انقر على أي سطر لتحميل أو تعديل التصريح المناظر',
    noSubmissions: 'لا توجد إدخالات مسجلة حالياً.',
    warnDeclPmReel: 'تصريح المعنويين (النظام الحقيقي) يتجاوز عدد المجتمع الضريبي.',
    warnDeclPmForfait: 'تصريح المعنويين (النظام الجزافي) يتجاوز عدد المجتمع الضريبي.',
    warnDeclPpReel: 'تصريح الطبيعيين (النظام الحقيقي) يتجاوز عدد المجتمع الضريبي.',
    warnDeclPpForfait: 'تصريح الطبيعيين (النظام الجزافي) يتجاوز عدد المجتمع الضريبي.',
    warnPaieExceeds: 'بعض أحجام الدفع الإلكتروني تتجاوز المجتمع الضريبي المصرح به.',

    // Admin
    structuresTab: 'الهياكل',
    usersTab: 'المستخدمون',
    auditTab: 'سجل التدقيق',
    datasourceTab: 'مصدر البيانات',
    seedNational: 'تهيئة الدليل الوطني للهياكل',
    seeding: 'جاري التهيئة...',
    sviTotal: 'مصالح الوعاء (الإجمالي)',
    newDri: 'مديرية جهوية جديدة (DRI)',
    addDri: 'إضافة مديرية جهوية',
    newDiw: 'مديرية ولائية جديدة (DIW)',
    addDiw: 'إضافة مديرية ولائية',
    newStructure: 'هيكل جديد (CDI / CPI / SVI)',
    addStructure: 'إضافة هيكل عملياتي',
    directoryTitle: 'دليل الهياكل العملياتية',
    searchStructPlaceholder: 'بحث بالاسم، الرمز، المصلحة...',
    allTypes: 'جميع الأنواع',
    deleteStructure: 'حذف هذا الهيكل',
    noStructureMatch: 'لا يوجد أي هيكل يطابق بحثكم.',
    createUserTitle: 'إنشاء حساب مستخدم أو حساب تجريبي',
    fullName: 'الاسم الكامل',
    emailPlaceholder: 'البريد الإلكتروني (مثال: agent.oran@dgi-algerie.dz)',
    passwordPlaceholder: 'كلمة المرور (6 أحرف كحد أدنى)',
    allDrisNational: 'كل المديريات الجهوية (نطاق وطني)',
    allDiwsOfDri: 'كل مديريات الولاية التابعة للجهة',
    allUnitsOfDiw: 'كل هياكل مديرية الولاية',
    createAccountBtn: 'إنشاء وتفعيل الحساب',
    creating: 'جاري الإنشاء...',
    rbacTitle: 'صلاحيات وأدوار المستخدمين (RBAC)',
    rbacSubtitle: 'تعيين الأدوار (عون إدخال، مدير عام، مسؤول نظام) ونطاقات الاختصاص الإقليمية.',
    userCol: 'المستخدم',
    roleCol: 'الدور (RBAC)',
    territoryCol: 'النطاق الإقليمي',
    editRole: 'تعديل الدور',
    cancel: 'إلغاء',
    auditTitle: 'سجل التدقيق غير القابل للتعديل',
    auditSubtitle: 'تتبع زمني دقيق لكافة عمليات الإدخال والنشر وتعديل الصلاحيات.',
    timestamp: 'التوقيت والتاريخ',
    actor: 'المستخدم الفاعل',
    actionCol: 'الإجراء',
    detailCol: 'التفاصيل',
    noAuditLogs: 'لا توجد أحداث مسجلة حالياً.',
    justNow: 'الآن',
    codeCol: 'الرمز',
    typeCol: 'النوع / النوع الفرعي',
    regionLabel: 'المنطقة',

    // Import modal
    importModalTitle: 'استيراد التصريحات الجبائية',
    importModalSubtitle: 'استيراد ملف Excel (.xlsx, .xls) أو CSV أو JSON متوافق مع النموذج الرسمي للمديرية العامة للضرائب',
    tabFile: 'ملف (Excel / CSV / JSON)',
    tabTemplate: 'توليد نموذج فارغ',
    dropFileHelp: 'اسحب وأفلت ملفك هنا، أو تصفح جهازك',
    chooseFile: 'اختيار ملف',
    sampleFormatDesc: 'نموذج رسمي قابل للتحميل معبأ مسبقاً بالأعمدة المعتمدة',
    batchImportBtn: 'استيراد ونشر جماعي',
    applyFormBtn: 'تحميل في استمارة الإدخال',
    close: 'إغلاق',
  },
  en: {
    dgiTitle: 'DGI Algeria',
    subtitle: 'Tax Statistics',
    ministry: 'People’s Democratic Republic of Algeria · Ministry of Finance',
    navDg: 'DG Executive Dashboard',
    navMap: '58 Wilayas Map',
    navAgent: 'Data Entry',
    navAdmin: 'Administration & Roles',
    navActivity: 'Activity Log',
    navMessages: 'Internal Messaging',
    logout: 'Sign Out',
    nationalScope: 'National Scope',
    period: 'Fiscal Period',
    dri: 'Regional Direction (DRI)',
    diw: 'Wilaya Direction (DIW)',
    structureType: 'Structure Type',
    reset: 'Reset',
    exportCsv: 'Export CSV',
    exportJson: 'Export JSON',
    exportExcel: 'Export Excel (.xlsx)',
    exportPdf: 'Export PDF',
    printReport: 'Print Report',
    printPreviewTitle: 'DGI Report Preview & PDF Export',
    printSandboxNotice: 'Your browser blocked the direct print dialog inside this embedded frame. Click "Download PDF (.pdf)" to generate and download the official PDF report immediately.',
    downloadPrintableReport: 'Download PDF (.pdf)',
    tryBrowserPrint: 'Print (Ctrl+P)',
    closeModal: 'Close',
    popFiscal: 'Tax Population',
    pm: 'Corporate (PM)',
    pp: 'Individuals (PP)',
    telDecl: 'E-Declarations',
    telPaie: 'E-Payments',
    transformation: 'Conversion (Pay/Decl)',
    realVsForfait: 'Actual vs Lump-sum',
    activeStructures: 'Recorded Structures (Real-time)',
    realPop: 'Actual Regime (Pop.)',
    forfaitPop: 'Lump-sum Regime (Pop.)',
    realDecl: 'Actual Decl.',
    forfaitDecl: 'Lump-sum Decl.',
    monthlyTrend: 'Monthly Evolution of Indicators',
    hierarchicalAnalysis: 'Territorial Hierarchical Analysis',
    searchWilaya: 'Search wilaya...',
    zoomNational: '58 Wilayas',
    zoomNorth: 'North & High Plateaus',
    zoomCentre: 'Centre (Algiers · Blida)',
    previewHover: 'Hover preview · Click to filter',
    selectedWilaya: 'Selected Wilaya',
    cdiLabel: 'CDI (Tax Centers)',
    cpiLabel: 'CPI (Proximity Centers)',
    sviRecetteLabel: 'SVI · Receiverships',
    sviInspectionLabel: 'SVI · Inspections',
    saveData: 'Save Data',
    importFile: 'Import (Excel / CSV / JSON)',
    dgTitle: 'Executive Dashboard & National KPIs',
    dgSubtitle: 'Real-time consolidation by DRI, DIW and operational structures',
    mapTitle: 'National Cartography · 58 Wilayas',
    mapSubtitle: 'Interactive geographical exploration of tax indicators by wilaya, DIW and structures',
    agentTitle: 'Tax Statistics Data Entry',
    agentSubtitle: 'Enter metrics by operational structure (CPI, CDI, SVI Receivership / Inspection), legal nature and tax regime.',
    adminTitle: 'Central Administration & RBAC',
    adminSubtitle: 'Management of territorial network (DRI, DIW, CPI, CDI, SVI), user permissions and immutable audit logs.',
    allDris: 'All DRIs',
    allDiws: 'All DIWs',
    allStructures: 'All structures',
    allPeriods: 'All periods',
    latestPeriod: 'Latest',
    previous: 'Previous',
    next: 'Next',
    actions: 'Actions',
    status: 'Status',
    active: 'Active',
    inactive: 'Inactive',
    observations: 'Observations',
    searchPlaceholder: 'Search...',
    loading: 'Loading...',
    unauthorized: 'Account pending authorization',
    loginTitle: 'Portal Sign In',
    signIn: 'Sign In',
    emailLabel: 'Username / Email',
    passwordLabel: 'Password',
    entityStructure: 'Entity / Structure',
    popFiscalShort: 'Tax Pop.',
    popPmPp: 'PM / PP Pop.',
    declRate: 'Decl. Rate',
    paieRate: 'Pay. Rate',
    byDri: 'By DRI',
    byDiw: 'By DIW',
    byUnit: 'By Structure',
    noDeclarationsMatch: 'No declarations match the selected criteria.',
    linesCount: 'rows',
    ratePm: 'Corporate Rate',
    ratePp: 'Individual Rate',
    drilldownSubtitle: 'Click on a DRI or DIW to drill down to operational structures (CPI, CDI, SVI)',
    structuresCount: 'structures',
    chartCatTitle: 'Comparison by Category & Tax Regime',
    chartCatSubtitle: 'Tax Population, E-Declarations and E-Payments (Corporate / Individual · Actual / Lump-sum)',
    chartStructTitle: 'Breakdown by Structure Type',
    chartStructSubtitle: 'CDI · CPI · SVI Receiverships · SVI Inspections',
    chartTerritorialTitle: 'Territorial Comparison',
    chartTerritorialVolumesSub: 'Consolidated volumes: Population, E-Declarations and E-Payments',
    chartTerritorialRatesSub: 'Adoption rates: E-Declaration (%) vs E-Payment (%)',
    chartSegmentTitle: 'Corporate / Individual & Regime Breakdown',
    chartSegmentSubtitle: 'Share of Corporate & Individual Taxpayers',
    chartMonthlyTitle: 'Monthly Evolution of Indicators',
    chartMonthlySubtitle: 'Chronological tracking across active territorial and structural scope',
    volumes: 'Volumes',
    rates: 'Rates (%)',
    rateDecl: 'E-Declaration Rate',
    ratePaie: 'E-Payment Rate',
    popReelShort: 'Actual Regime Pop.',
    popForfaitShort: 'Lump-sum Pop.',
    declReelShort: 'Actual Decl.',
    declForfaitShort: 'Lump-sum Decl.',
    pmReel: 'Corp. · Actual',
    pmForfait: 'Corp. · Lump-sum',
    ppReel: 'Indiv. · Actual',
    ppForfait: 'Indiv. · Lump-sum (IFU)',
    pmReelFull: 'Corporate · Actual Regime',
    pmForfaitFull: 'Corporate · Lump-sum Regime',
    ppReelFull: 'Individual · Actual Regime',
    ppForfaitFull: 'Individual · Lump-sum Regime (IFU)',
    headcount: 'Count:',
    share: 'Share:',
    total: 'Total',
    displayedEntities: 'Displayed entities:',
    noDataForFilter: 'No tax data available for the selected scope.',
    noStructureForFilter: 'No active structure for this filter.',
    noTerritorialData: 'No territorial entity to compare for this filter.',
    noMonthlyData: 'No monthly data available for this filter.',
    cdiOnly: 'CDI only',
    cpiOnly: 'CPI only',
    sviAll: 'SVI (Receiverships + Inspections)',
    sviRecetteOnly: 'SVI · Receivership only',
    sviInspectionOnly: 'SVI · Inspection only',
    published: 'Published',
    draft: 'Draft',

    mapNational58: 'National Cartography of 58 Wilayas',
    mapInstructions: 'Hover over a wilaya to view indicators and operational structures (CDI, CPI, SVI) above the map, or click to filter',
    mapDeclRate: 'Decl. Rate %',
    mapPaieRate: 'Pay. Rate %',
    mapPop: 'Population',
    zoomReset: 'National View',
    activeScope: 'Active Scope',
    retainedDeclarations: 'Retained Declarations',
    ratePmPp: 'Corporate / Individual Rate',
    structureDetail: 'Structures Detail',
    declarationsForPeriod: 'declaration(s) for',
    diwDri: 'DIW / DRI',
    noStructureType: 'No structure of this type',
    territorialPreview: 'Territorial & structural preview:',
    territorialPreviewHelp: 'Move cursor over a wilaya to view metrics alongside CDI, CPI, SVI Receiverships and SVI Inspections.',
    nationalStructures: 'national structures',
    taxVolume: 'Tax volume:',
    adoptionRate: 'Adoption rate:',
    scaleLow: 'Low',
    scaleModerate: 'Moderate',
    scaleMedium: 'Medium',
    scaleHigh: 'High',
    scaleVeryHigh: 'Very High',
    mappedWilayasCount: '58 / 58 wilayas mapped',
    clearTerritory: 'Clear',
    diwListHeader: 'Wilaya Tax Directorate(s)',
    activeScopeNational: 'Active scope: National (58 Wilayas · 61 DIW)',
    activeScopeDri: 'Active scope:',
    clickWilayaHint: 'Click on a wilaya on the map or in the list below to filter data and structures.',
    noWilayaFound: 'No wilaya found.',
    wilayaLabel: 'Wilaya',
    pageLabel: 'Page',
    mapAriaLabel: "Interactive map of Algeria's 58 wilayas",
    popColon: 'Population:',
    declColon: 'E-Decl.:',
    paieColon: 'E-Payment:',
    popShortColon: 'Pop:',

    // Saisie Statistique
    declarationPeriod: 'Declaration Period',
    noDiwAvailable: 'No DIW available',
    noStructureAvailable: 'No structure available',
    recordedRealtime: 'Recorded data (real-time)',
    newEntryForPeriod: 'New entry for',
    entryMatrixTitle: 'Tax Data Entry Matrix',
    entryMatrixSubtitle: 'Taxpayer counts and declarations by category and taxation regime',
    fiscalIndicator: 'Fiscal Indicator',
    rowPopFiscal: '1. Tax Population',
    subPopFiscal: 'Active registered taxpayers',
    rowTelDecl: '2. E-Declarations',
    subTelDecl: 'Declarations submitted online',
    rowTelPaie: '3. E-Payments',
    subTelPaie: 'Validated electronic payments',
    observationsOptional: 'Observations / Structure notes (optional)',
    observationsPlaceholder: 'Any details regarding discrepancies, adjustments or IFU campaigns...',
    saving: 'Saving...',
    historyTitle: 'Entry history within your jurisdiction',
    historySubtitle: 'Click any row to load or edit the corresponding declaration',
    noSubmissions: 'No entries recorded yet.',
    warnDeclPmReel: 'Corporate actual declaration exceeds registered population.',
    warnDeclPmForfait: 'Corporate lump-sum declaration exceeds registered population.',
    warnDeclPpReel: 'Individual actual declaration exceeds registered population.',
    warnDeclPpForfait: 'Individual lump-sum declaration exceeds registered population.',
    warnPaieExceeds: 'Some payment counts exceed reported tax population.',

    // Admin
    structuresTab: 'Structures',
    usersTab: 'Users',
    auditTab: 'Audit Log',
    datasourceTab: 'Data Source',
    seedNational: 'Initialize National Directory',
    seeding: 'Initializing...',
    sviTotal: 'SVI (Total)',
    newDri: 'New DRI',
    addDri: 'Add DRI',
    newDiw: 'New DIW',
    addDiw: 'Add DIW',
    newStructure: 'New Structure (CPI / CDI / SVI)',
    addStructure: 'Add Structure',
    directoryTitle: 'Operational Structures Directory',
    searchStructPlaceholder: 'Search name, code, SVI...',
    allTypes: 'All types',
    deleteStructure: 'Delete this structure',
    noStructureMatch: 'No structures match your search.',
    createUserTitle: 'Create User Account or Test Account',
    fullName: 'Full Name',
    emailPlaceholder: 'Email address (e.g. agent.oran@dgi-algerie.dz)',
    passwordPlaceholder: 'Password (min. 6 chars)',
    allDrisNational: 'All DRIs (National)',
    allDiwsOfDri: 'All DIWs of DRI',
    allUnitsOfDiw: 'All structures of DIW',
    createAccountBtn: 'Create and activate account',
    creating: 'Creating...',
    rbacTitle: 'User Roles & Permissions (RBAC)',
    rbacSubtitle: 'Assign roles (Data Entry Agent, Director General, Administrator) and territorial jurisdictions.',
    userCol: 'User',
    roleCol: 'RBAC Role',
    territoryCol: 'Territorial Scope',
    editRole: 'Edit role',
    cancel: 'Cancel',
    auditTitle: 'Immutable Audit Log',
    auditSubtitle: 'Timestamped traceability of data entries, publications and permission updates.',
    timestamp: 'Timestamp',
    actor: 'Actor',
    actionCol: 'Action',
    detailCol: 'Details',
    noAuditLogs: 'No audit events recorded yet.',
    justNow: 'Just now',
    codeCol: 'Code',
    typeCol: 'Type / Subtype',
    regionLabel: 'Region',

    // Import modal
    importModalTitle: 'Import Tax Declarations',
    importModalSubtitle: 'Import an Excel (.xlsx, .xls), CSV or JSON file conforming to the official DGI schema',
    tabFile: 'File (Excel / CSV / JSON)',
    tabTemplate: 'Generate Template',
    dropFileHelp: 'Drag and drop your file here, or browse your local drive',
    chooseFile: 'Choose a file',
    sampleFormatDesc: 'Official downloadable template pre-filled with validated header columns',
    batchImportBtn: 'Import and publish in bulk',
    applyFormBtn: 'Load into entry form',
    close: 'Close',
  },
};

export const WILAYA_NAMES_AR: Record<string, string> = {
  '01': 'أدرار',
  '02': 'الشلف',
  '03': 'الأغواط',
  '04': 'أم البواقي',
  '05': 'باتنة',
  '06': 'بجاية',
  '07': 'بسكرة',
  '08': 'بشار',
  '09': 'البليدة',
  '10': 'البويرة',
  '11': 'تمنراست',
  '12': 'تبسة',
  '13': 'تلمسان',
  '14': 'تيارت',
  '15': 'تيزي وزو',
  '16': 'الجزائر',
  '17': 'الجلفة',
  '18': 'جيجل',
  '19': 'سطيف',
  '20': 'سعيدة',
  '21': 'سكيكدة',
  '22': 'سيدي بلعباس',
  '23': 'عنابة',
  '24': 'قالمة',
  '25': 'قسنطينة',
  '26': 'المدية',
  '27': 'مستغانم',
  '28': 'المسيلة',
  '29': 'معسكر',
  '30': 'ورقلة',
  '31': 'وهران',
  '32': 'البيض',
  '33': 'إليزي',
  '34': 'برج بوعريريج',
  '35': 'بومرداس',
  '36': 'الطارف',
  '37': 'تندوف',
  '38': 'تيسمسيلت',
  '39': 'الوادي',
  '40': 'خنشلة',
  '41': 'سوق أهراس',
  '42': 'تيبازة',
  '43': 'ميلة',
  '44': 'عين الدفلى',
  '45': 'النعامة',
  '46': 'عين تموشنت',
  '47': 'غرداية',
  '48': 'غليزان',
  '49': 'تيميمون',
  '50': 'برج باجي مختار',
  '51': 'أولاد جلال',
  '52': 'بني عباس',
  '53': 'عين صالح',
  '54': 'عين قزام',
  '55': 'تقرت',
  '56': 'جانت',
  '57': 'المغير',
  '58': 'المنيعة',
};

export const WILAYA_NAMES_EN: Record<string, string> = {
  '01': 'Adrar',
  '02': 'Chlef',
  '03': 'Laghouat',
  '04': 'Oum El Bouaghi',
  '05': 'Batna',
  '06': 'Bejaia',
  '07': 'Biskra',
  '08': 'Bechar',
  '09': 'Blida',
  '10': 'Bouira',
  '11': 'Tamanrasset',
  '12': 'Tebessa',
  '13': 'Tlemcen',
  '14': 'Tiaret',
  '15': 'Tizi Ouzou',
  '16': 'Algiers',
  '17': 'Djelfa',
  '18': 'Jijel',
  '19': 'Setif',
  '20': 'Saida',
  '21': 'Skikda',
  '22': 'Sidi Bel Abbes',
  '23': 'Annaba',
  '24': 'Guelma',
  '25': 'Constantine',
  '26': 'Medea',
  '27': 'Mostaganem',
  '28': "M'Sila",
  '29': 'Mascara',
  '30': 'Ouargla',
  '31': 'Oran',
  '32': 'El Bayadh',
  '33': 'Illizi',
  '34': 'Bordj Bou Arreridj',
  '35': 'Boumerdes',
  '36': 'El Tarf',
  '37': 'Tindouf',
  '38': 'Tissemsilt',
  '39': 'El Oued',
  '40': 'Khenchela',
  '41': 'Souk Ahras',
  '42': 'Tipaza',
  '43': 'Mila',
  '44': 'Ain Defla',
  '45': 'Naama',
  '46': 'Ain Temouchent',
  '47': 'Ghardaia',
  '48': 'Relizane',
  '49': 'Timimoun',
  '50': 'Bordj Badji Mokhtar',
  '51': 'Ouled Djellal',
  '52': 'Beni Abbes',
  '53': 'In Salah',
  '54': 'In Guezzam',
  '55': 'Touggourt',
  '56': 'Djanet',
  '57': "El M'Ghair",
  '58': 'El Meniaa',
};

export function localizeWilaya(code: string, fallbackName: string, lang: Language): string {
  const normCode = code.padStart(2, '0');
  if (lang === 'ar') {
    return WILAYA_NAMES_AR[normCode] || fallbackName;
  }
  if (lang === 'en') {
    return WILAYA_NAMES_EN[normCode] || fallbackName;
  }
  return fallbackName;
}

export function localizeDri(dri: { name: string; region: string }, lang: Language): string {
  if (lang === 'fr') return dri.name;
  const name = dri.name;
  if (name.includes('Alger')) {
    return lang === 'ar' ? 'المديرية الجهوية للضرائب الجزائر' : 'Regional Direction Algiers (DRI)';
  }
  if (name.includes('Oran')) {
    return lang === 'ar' ? 'المديرية الجهوية للضرائب وهران' : 'Regional Direction Oran (DRI)';
  }
  if (name.includes('Constantine')) {
    return lang === 'ar' ? 'المديرية الجهوية للضرائب قسنطينة' : 'Regional Direction Constantine (DRI)';
  }
  if (name.includes('Blida')) {
    return lang === 'ar' ? 'المديرية الجهوية للضرائب البليدة' : 'Regional Direction Blida (DRI)';
  }
  if (name.includes('Annaba')) {
    return lang === 'ar' ? 'المديرية الجهوية للضرائب عنابة' : 'Regional Direction Annaba (DRI)';
  }
  if (name.includes('Ouargla')) {
    return lang === 'ar' ? 'المديرية الجهوية للضرائب ورقلة' : 'Regional Direction Ouargla (DRI)';
  }
  if (name.includes('Bechar')) {
    return lang === 'ar' ? 'المديرية الجهوية للضرائب بشار' : 'Regional Direction Bechar (DRI)';
  }
  if (name.includes('Setif')) {
    return lang === 'ar' ? 'المديرية الجهوية للضرائب سطيف' : 'Regional Direction Setif (DRI)';
  }
  if (name.includes('Chlef')) {
    return lang === 'ar' ? 'المديرية الجهوية للضرائب الشلف' : 'Regional Direction Chlef (DRI)';
  }
  return name.replace('DRI', lang === 'ar' ? 'DRI (المديرية الجهوية)' : 'DRI');
}

export function localizeDiw(diw: { name: string; wilayaCode: string }, lang: Language): string {
  if (lang === 'fr') return diw.name;
  const normCode = diw.wilayaCode.padStart(2, '0');
  const wAr = WILAYA_NAMES_AR[normCode];
  const wEn = WILAYA_NAMES_EN[normCode];

  if (lang === 'ar') {
    if (wAr) {
      if (diw.name.includes('EST') || diw.name.includes('Est')) return `مديرية الضرائب لولاية ${wAr} - شرق`;
      if (diw.name.includes('OUEST') || diw.name.includes('Ouest')) return `مديرية الضرائب لولاية ${wAr} - غرب`;
      if (diw.name.includes('CENTRE') || diw.name.includes('Centre')) return `مديرية الضرائب لولاية ${wAr} - وسط`;
      return `مديرية الضرائب لولاية ${wAr}`;
    }
    return diw.name
      .replace(/^DIW\s+DE\s+/i, `مديرية الضرائب لولاية ${diw.wilayaCode} - `)
      .replace(/^DIW\s+D['’]/i, `مديرية الضرائب لولاية ${diw.wilayaCode} - `)
      .replace(/^DIW\s+/i, `مديرية الضرائب لولاية ${diw.wilayaCode} - `);
  }

  if (wEn) {
    if (diw.name.includes('EST') || diw.name.includes('Est')) return `Wilaya Tax Directorate of ${wEn} East`;
    if (diw.name.includes('OUEST') || diw.name.includes('Ouest')) return `Wilaya Tax Directorate of ${wEn} West`;
    if (diw.name.includes('CENTRE') || diw.name.includes('Centre')) return `Wilaya Tax Directorate of ${wEn} Center`;
    return `Wilaya Tax Directorate of ${wEn}`;
  }
  return diw.name.replace(/^DIW\s+/i, `Wilaya Direction ${diw.wilayaCode} of `);
}

export function localizeUnit(unit: { name: string; type: string; sviName?: string }, lang: Language): string {
  if (lang === 'fr') return unit.name;
  if (lang === 'ar') {
    if (unit.type === 'CDI') return unit.name.replace('CDI', 'مركز الضرائب (CDI)');
    if (unit.type === 'CPI') return unit.name.replace('CPI', 'مركز الجوار الضريبي (CPI)');
    if (unit.type === 'SVI') return unit.name.replace('SVI', 'مصلحة وعاء وتفتيش (SVI)');
    return unit.name;
  }
  if (unit.type === 'CDI') return unit.name.replace('CDI', 'Tax Center (CDI)');
  if (unit.type === 'CPI') return unit.name.replace('CPI', 'Proximity Tax Center (CPI)');
  if (unit.type === 'SVI') return unit.name.replace('SVI', 'Tax Assessment & Inspection (SVI)');
  return unit.name;
}
