export const languageOptions = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'pt-BR', label: 'Português (Brasil)' },
  { code: 'it', label: 'Italiano' },
  { code: 'es', label: 'Español' }
]

const strings = {
  // Nav menu
  navDashboard: { en: 'Dashboard', fr: 'Tableau de bord', 'pt-BR': 'Painel', it: 'Dashboard', es: 'Panel' },
  navActivity: { en: 'Activity', fr: 'Activité', 'pt-BR': 'Atividade', it: 'Attività', es: 'Actividad' },
  navBills: { en: 'Bills', fr: 'Factures', 'pt-BR': 'Contas', it: 'Bollette', es: 'Facturas' },
  navSubscriptions: { en: 'Subscriptions', fr: 'Abonnements', 'pt-BR': 'Assinaturas', it: 'Abbonamenti', es: 'Suscripciones' },
  subsAMonth: { en: 'A month', fr: 'Par mois', 'pt-BR': 'Por mês', it: 'Al mese', es: 'Al mes' },
  subsAYear: { en: 'A year', fr: 'Par an', 'pt-BR': 'Por ano', it: "All'anno", es: 'Al año' },
  subsActive: { en: 'Active', fr: 'Actifs', 'pt-BR': 'Ativas', it: 'Attivi', es: 'Activas' },
  subsLate: { en: 'Late, maybe cancelled', fr: 'En retard, peut-être résiliés', 'pt-BR': 'Atrasadas, talvez canceladas', it: 'In ritardo, forse disdetti', es: 'Atrasadas, quizá canceladas' },
  subsStopped: { en: 'Stopped recently', fr: 'Arrêtés récemment', 'pt-BR': 'Paradas recentemente', it: 'Fermati di recente', es: 'Paradas hace poco' },
  subsHidden: { en: 'Hidden', fr: 'Masqués', 'pt-BR': 'Ocultas', it: 'Nascosti', es: 'Ocultas' },
  subsHint: { en: 'Charges that repeat at a steady rhythm, found in your transactions.', fr: 'Des paiements qui reviennent à un rythme régulier, trouvés dans vos transactions.', 'pt-BR': 'Cobranças que se repetem num ritmo regular, encontradas nas suas transações.', it: 'Addebiti che si ripetono a ritmo regolare, trovati nelle tue transazioni.', es: 'Cargos que se repiten a un ritmo regular, encontrados en tus transacciones.' },
  subsEmpty: { en: 'Nothing found yet. Gild needs three charges at a steady rhythm to spot one.', fr: "Rien pour l'instant. Gild a besoin de trois paiements réguliers pour en repérer un.", 'pt-BR': 'Nada ainda. O Gild precisa de três cobranças regulares para identificar uma.', it: 'Ancora niente. Gild ha bisogno di tre addebiti regolari per riconoscerne uno.', es: 'Nada todavía. Gild necesita tres cargos regulares para detectar uno.' },
  inBills: { en: 'In bills', fr: 'Dans les factures', 'pt-BR': 'Nas contas', it: 'Nelle bollette', es: 'En facturas' },
  notABill: { en: 'not a bill', fr: "pas une facture", 'pt-BR': 'não é conta', it: 'non è una bolletta', es: 'no es factura' },
  nextAround: { en: 'Next ~', fr: 'Prochain ~', 'pt-BR': 'Próxima ~', it: 'Prossimo ~', es: 'Próximo ~' },
  expectedOn: { en: 'Expected', fr: 'Attendu le', 'pt-BR': 'Esperada em', it: 'Previsto il', es: 'Esperado el' },
  notChargedYet: { en: 'not charged yet', fr: 'pas encore prélevé', 'pt-BR': 'ainda não cobrada', it: 'non ancora addebitato', es: 'aún sin cobrar' },
  lastChargedOn: { en: 'Last', fr: 'Dernier', 'pt-BR': 'Última', it: 'Ultimo', es: 'Último' },
  timesCharged: { en: 'times', fr: 'fois', 'pt-BR': 'vezes', it: 'volte', es: 'veces' },
  weekly: { en: 'Weekly', fr: 'Hebdomadaire', 'pt-BR': 'Semanal', it: 'Settimanale', es: 'Semanal' },
  monthly: { en: 'Monthly', fr: 'Mensuel', 'pt-BR': 'Mensal', it: 'Mensile', es: 'Mensual' },
  addAsBill: { en: 'Add as bill', fr: 'Ajouter en facture', 'pt-BR': 'Adicionar como conta', it: 'Aggiungi come bolletta', es: 'Añadir como factura' },
  hideSub: { en: "Hide, it isn't one", fr: "Masquer, ce n'en est pas un", 'pt-BR': 'Ocultar, não é assinatura', it: 'Nascondi, non lo è', es: 'Ocultar, no lo es' },
  unhideSub: { en: 'Show again', fr: 'Réafficher', 'pt-BR': 'Mostrar de novo', it: 'Mostra di nuovo', es: 'Mostrar otra vez' },
  showHidden: { en: 'Show hidden', fr: 'Afficher les masqués', 'pt-BR': 'Mostrar ocultas', it: 'Mostra nascosti', es: 'Mostrar ocultas' },
  latePill: { en: 'Late', fr: 'En retard', 'pt-BR': 'Atrasada', it: 'In ritardo', es: 'Atrasada' },
  stoppedPill: { en: 'Stopped', fr: 'Arrêté', 'pt-BR': 'Parada', it: 'Fermato', es: 'Parada' },
  remPaydayTitle: { en: "It's payday.", fr: "C'est jour de paie.", 'pt-BR': 'Hoje é dia de pagamento.', it: 'Oggi arriva lo stipendio.', es: 'Hoy es día de cobro.' },
  remPaydayBody: { en: "Check what's safe to spend this period.", fr: 'Regardez ce que vous pouvez dépenser cette période.', 'pt-BR': 'Veja quanto você pode gastar neste período.', it: 'Guarda quanto puoi spendere in questo periodo.', es: 'Mira cuánto puedes gastar este periodo.' },
  remPaydayBodyMove: { en: "Move {amount} to {name}, then check what's safe to spend.", fr: 'Virez {amount} vers {name}, puis regardez ce que vous pouvez dépenser.', 'pt-BR': 'Transfira {amount} para {name} e veja quanto pode gastar.', it: 'Sposta {amount} su {name}, poi guarda quanto puoi spendere.', es: 'Pasa {amount} a {name} y mira cuánto puedes gastar.' },
  remPaydayBodyHidden: { en: "Move your savings, then check what's safe to spend.", fr: 'Mettez votre épargne de côté, puis regardez ce que vous pouvez dépenser.', 'pt-BR': 'Guarde sua poupança e veja quanto pode gastar.', it: 'Metti da parte i risparmi, poi guarda quanto puoi spendere.', es: 'Aparta tu ahorro y mira cuánto puedes gastar.' },
  remYourSavings: { en: 'your savings', fr: 'votre épargne', 'pt-BR': 'sua poupança', it: 'i tuoi risparmi', es: 'tu ahorro' },
  remBillTitle: { en: 'Due tomorrow:', fr: 'À payer demain :', 'pt-BR': 'Vence amanhã:', it: 'Scade domani:', es: 'Vence mañana:' },
  remTwoBills: { en: '{a} and {b}.', fr: '{a} et {b}.', 'pt-BR': '{a} e {b}.', it: '{a} e {b}.', es: '{a} y {b}.' },
  remMoreBills: { en: '{a}, and {n} more.', fr: '{a}, et {n} autres.', 'pt-BR': '{a}, e mais {n}.', it: '{a}, e altre {n}.', es: '{a}, y {n} más.' },
  remBillTitleHidden: { en: 'A bill is due tomorrow.', fr: 'Une facture est à payer demain.', 'pt-BR': 'Uma conta vence amanhã.', it: 'Una bolletta scade domani.', es: 'Una factura vence mañana.' },
  remBillsTitleHidden: { en: '{n} bills are due tomorrow.', fr: '{n} factures sont à payer demain.', 'pt-BR': '{n} contas vencem amanhã.', it: '{n} bollette scadono domani.', es: '{n} facturas vencen mañana.' },
  remBillBodyHidden: { en: 'Open Gild to see which.', fr: 'Ouvrez Gild pour voir lesquelles.', 'pt-BR': 'Abra o Gild para ver quais.', it: 'Apri Gild per vedere quali.', es: 'Abre Gild para ver cuáles.' },
  remLogTitle: { en: 'Nothing logged since {day}.', fr: 'Rien de noté depuis {day}.', 'pt-BR': 'Nada registrado desde {day}.', it: 'Niente registrato da {day}.', es: 'Nada anotado desde el {day}.' },
  remLogBody: { en: "Add what you've spent so safe to spend stays right.", fr: 'Ajoutez vos dépenses pour que le montant dépensable reste juste.', 'pt-BR': 'Adicione o que gastou para o valor disponível continuar certo.', it: 'Aggiungi quello che hai speso, così lo spendibile resta giusto.', es: 'Añade lo que has gastado para que lo disponible siga siendo correcto.' },
  remGoalTitle: { en: '{name} is behind.', fr: '{name} prend du retard.', 'pt-BR': '{name} está atrasada.', it: '{name} è in ritardo.', es: '{name} va con retraso.' },
  remGoalBody: { en: '{left} to go, {per} at each of {n} paydays.', fr: 'Encore {left}, soit {per} à chacune des {n} paies.', 'pt-BR': 'Faltam {left}, {per} em cada um dos {n} pagamentos.', it: 'Mancano {left}, {per} a ognuno dei {n} stipendi.', es: 'Faltan {left}, {per} en cada uno de los {n} cobros.' },
  remGoalBodyHidden: { en: 'Open Gild to see what it needs.', fr: 'Ouvrez Gild pour voir ce qu’il faut.', 'pt-BR': 'Abra o Gild para ver o que falta.', it: 'Apri Gild per vedere cosa serve.', es: 'Abre Gild para ver qué necesita.' },
  reminders: { en: 'Reminders', fr: 'Rappels', 'pt-BR': 'Lembretes', it: 'Promemoria', es: 'Recordatorios' },
  remPayday: { en: 'Payday', fr: 'Jour de paie', 'pt-BR': 'Dia de pagamento', it: 'Stipendio', es: 'Día de cobro' },
  remPaydaySub: { en: 'On payday morning, with your savings transfers', fr: 'Le matin de la paie, avec vos virements d’épargne', 'pt-BR': 'Na manhã do pagamento, com suas transferências para poupança', it: 'La mattina dello stipendio, con i trasferimenti ai risparmi', es: 'La mañana del cobro, con tus transferencias de ahorro' },
  remBills: { en: 'Bills due', fr: 'Factures à payer', 'pt-BR': 'Contas a vencer', it: 'Bollette in scadenza', es: 'Facturas por vencer' },
  remBillsSub: { en: 'The day before each unpaid bill', fr: 'La veille de chaque facture impayée', 'pt-BR': 'Um dia antes de cada conta não paga', it: 'Il giorno prima di ogni bolletta non pagata', es: 'El día antes de cada factura sin pagar' },
  remNothing: { en: 'Nothing logged', fr: 'Rien de noté', 'pt-BR': 'Nada registrado', it: 'Niente registrato', es: 'Nada anotado' },
  remNothingSub: { en: 'After 3 days without a transaction', fr: 'Après 3 jours sans transaction', 'pt-BR': 'Depois de 3 dias sem transações', it: 'Dopo 3 giorni senza transazioni', es: 'Tras 3 días sin transacciones' },
  remGoals: { en: 'Goals', fr: 'Objectifs', 'pt-BR': 'Metas', it: 'Obiettivi', es: 'Metas' },
  remGoalsSub: { en: 'When a goal falls behind', fr: 'Quand un objectif prend du retard', 'pt-BR': 'Quando uma meta atrasa', it: 'Quando un obiettivo resta indietro', es: 'Cuando una meta se retrasa' },
  remLimits: { en: 'Limit warnings', fr: 'Alertes de limite', 'pt-BR': 'Avisos de limite', it: 'Avvisi sui limiti', es: 'Avisos de límite' },
  remLimitsSub: { en: 'In the app, at 80% and when over', fr: 'Dans l’app, à 80 % et en cas de dépassement', 'pt-BR': 'No app, aos 80% e ao passar', it: 'Nell’app, all’80% e quando superi', es: 'En la app, al 80 % y al pasarte' },
  remHide: { en: 'Hide amounts on the lock screen', fr: 'Masquer les montants sur l’écran verrouillé', 'pt-BR': 'Ocultar valores na tela bloqueada', it: 'Nascondi gli importi sulla schermata di blocco', es: 'Ocultar importes en la pantalla bloqueada' },
  remHideSub: { en: '"A bill is due tomorrow" instead of the name and amount', fr: '« Une facture est à payer demain » au lieu du nom et du montant', 'pt-BR': '"Uma conta vence amanhã" em vez do nome e valor', it: '"Una bolletta scade domani" invece di nome e importo', es: '"Una factura vence mañana" en lugar del nombre y el importe' },
  remTime: { en: 'Time', fr: 'Heure', 'pt-BR': 'Horário', it: 'Ora', es: 'Hora' },
  remDenied: { en: 'Notifications are off for Gild. Turn them on in the iPhone Settings app → GILD → Notifications.', fr: 'Les notifications sont désactivées pour Gild. Activez-les dans Réglages → GILD → Notifications.', 'pt-BR': 'As notificações do Gild estão desligadas. Ative em Ajustes → GILD → Notificações.', it: 'Le notifiche di Gild sono disattivate. Attivale in Impostazioni → GILD → Notifiche.', es: 'Las notificaciones de Gild están desactivadas. Actívalas en Ajustes → GILD → Notificaciones.' },
  remBrowserOnly: { en: 'Phone reminders work in the iPhone app. Limit warnings work everywhere.', fr: 'Les rappels fonctionnent dans l’app iPhone. Les alertes de limite fonctionnent partout.', 'pt-BR': 'Os lembretes funcionam no app do iPhone. Os avisos de limite funcionam em todo lugar.', it: 'I promemoria funzionano nell’app per iPhone. Gli avvisi sui limiti ovunque.', es: 'Los recordatorios funcionan en la app de iPhone. Los avisos de límite, en todas partes.' },
  remScheduled: { en: '{n} reminders scheduled', fr: '{n} rappels programmés', 'pt-BR': '{n} lembretes agendados', it: '{n} promemoria programmati', es: '{n} recordatorios programados' },
  limitNear: { en: '{name}: {spent} of {budget}', fr: '{name} : {spent} sur {budget}', 'pt-BR': '{name}: {spent} de {budget}', it: '{name}: {spent} su {budget}', es: '{name}: {spent} de {budget}' },
  limitNearSub: { en: '{pct}% used · {days} days left · about {perDay} a day', fr: '{pct} % utilisé · {days} jours restants · environ {perDay} par jour', 'pt-BR': '{pct}% usado · {days} dias restantes · cerca de {perDay} por dia', it: '{pct}% usato · {days} giorni rimasti · circa {perDay} al giorno', es: '{pct} % usado · quedan {days} días · unos {perDay} al día' },
  limitOver: { en: '{name} is over its limit', fr: '{name} dépasse sa limite', 'pt-BR': '{name} passou do limite', it: '{name} ha superato il limite', es: '{name} superó su límite' },
  limitOverSub: { en: '{spent} of {budget} · {days} days left', fr: '{spent} sur {budget} · {days} jours restants', 'pt-BR': '{spent} de {budget} · {days} dias restantes', it: '{spent} su {budget} · {days} giorni rimasti', es: '{spent} de {budget} · quedan {days} días' },
  planPromptTitle: { en: "It's payday. Plan this period?", fr: "C'est jour de paie. Planifier cette période ?", 'pt-BR': 'Dia de pagamento. Planejar este período?', it: 'È arrivato lo stipendio. Pianifichi questo periodo?', es: 'Es día de cobro. ¿Planificas este periodo?' },
  planPromptSub: { en: 'Two minutes: check your bills, what you set aside, and your spending limits.', fr: 'Deux minutes : vos factures, ce que vous mettez de côté et vos limites.', 'pt-BR': 'Dois minutos: suas contas, o que vai guardar e seus limites.', it: 'Due minuti: bollette, cosa metti da parte e i limiti di spesa.', es: 'Dos minutos: tus facturas, lo que apartas y tus límites.' },
  planIt: { en: 'Plan it', fr: 'Planifier', 'pt-BR': 'Planejar', it: 'Pianifica', es: 'Planificar' },
  notNow: { en: 'Not now', fr: 'Plus tard', 'pt-BR': 'Agora não', it: 'Non ora', es: 'Ahora no' },
  planOpen: { en: 'Plan this pay period', fr: 'Planifier cette période', 'pt-BR': 'Planejar este período', it: 'Pianifica questo periodo', es: 'Planificar este periodo' },
  planTitle: { en: 'Plan {period}', fr: 'Plan {period}', 'pt-BR': 'Plano {period}', it: 'Piano {period}', es: 'Plan {period}' },
  planIncome: { en: 'Income', fr: 'Revenus', 'pt-BR': 'Renda', it: 'Entrate', es: 'Ingresos' },
  planIncomeEstimate: { en: 'Last salary · changes when the real one lands', fr: 'Dernier salaire · change quand le vrai arrive', 'pt-BR': 'Último salário · muda quando o real cair', it: 'Ultimo stipendio · cambia quando arriva quello vero', es: 'Último sueldo · cambia cuando llegue el real' },
  planIncomeActual: { en: 'Salary in this period', fr: 'Salaire de cette période', 'pt-BR': 'Salário deste período', it: 'Stipendio di questo periodo', es: 'Sueldo de este periodo' },
  planBills: { en: 'Bills', fr: 'Factures', 'pt-BR': 'Contas', it: 'Bollette', es: 'Facturas' },
  planBillsSub: { en: '{n} bills', fr: '{n} factures', 'pt-BR': '{n} contas', it: '{n} bollette', es: '{n} facturas' },
  planSetAside: { en: 'Set aside', fr: 'Mis de côté', 'pt-BR': 'Guardar', it: 'Da parte', es: 'Apartado' },
  planLimits: { en: 'Spending limits', fr: 'Limites de dépenses', 'pt-BR': 'Limites de gastos', it: 'Limiti di spesa', es: 'Límites de gasto' },
  planLeft: { en: 'Left to plan', fr: 'Reste à planifier', 'pt-BR': 'Falta planejar', it: 'Da pianificare', es: 'Queda por planificar' },
  planOver: { en: 'Over by', fr: 'Dépassé de', 'pt-BR': 'Passou em', it: 'Oltre di', es: 'Te pasas en' },
  planJustThisPeriod: { en: 'Just this period', fr: 'Cette période seulement', 'pt-BR': 'Só neste período', it: 'Solo questo periodo', es: 'Solo este periodo' },
  planUsually: { en: 'Usually {amount}', fr: 'Habituellement {amount}', 'pt-BR': 'Normalmente {amount}', it: 'Di solito {amount}', es: 'Normalmente {amount}' },
  planSave: { en: 'Save plan', fr: 'Enregistrer le plan', 'pt-BR': 'Salvar plano', it: 'Salva piano', es: 'Guardar plan' },
  planPutLeft: { en: 'Put the {amount} left here', fr: 'Mettre les {amount} restants ici', 'pt-BR': 'Colocar os {amount} restantes aqui', it: 'Metti qui i {amount} rimasti', es: 'Poner aquí los {amount} que quedan' },
  planAsMuch: { en: 'As much as you can', fr: 'Autant que possible', 'pt-BR': 'O máximo que puder', it: 'Il più possibile', es: 'Todo lo que puedas' },
  planMin: { en: 'At least {amount}', fr: 'Au moins {amount}', 'pt-BR': 'No mínimo {amount}', it: 'Almeno {amount}', es: 'Al menos {amount}' },
  planGoneBy: { en: 'gone by {date} needs {amount} a payday', fr: 'pour solder au {date} : {amount} par paie', 'pt-BR': 'para quitar até {date}: {amount} por pagamento', it: 'per estinguerlo entro il {date}: {amount} a stipendio', es: 'para saldarla el {date}: {amount} por cobro' },
  planGoneByOk: { en: 'gone by {date} at this rate', fr: 'soldé au {date} à ce rythme', 'pt-BR': 'quitado até {date} neste ritmo', it: 'estinto entro il {date} a questo ritmo', es: 'saldada el {date} a este ritmo' },
  planOnTrack: { en: 'On track · {n} paydays to go', fr: 'En bonne voie · encore {n} paies', 'pt-BR': 'No ritmo · faltam {n} pagamentos', it: 'In linea · mancano {n} stipendi', es: 'En camino · quedan {n} cobros' },
  planNeeds: { en: 'Needs {amount} a payday to make it by {date}', fr: 'Il faut {amount} par paie pour y arriver au {date}', 'pt-BR': 'Precisa de {amount} por pagamento até {date}', it: 'Servono {amount} a stipendio entro il {date}', es: 'Necesita {amount} por cobro para el {date}' },
  leftToPay: { en: 'left to pay', fr: 'restant dû', 'pt-BR': 'a pagar', it: 'da pagare', es: 'por pagar' },
  payOffBy: { en: 'Pay off by', fr: 'Solder avant le', 'pt-BR': 'Quitar até', it: 'Estinguere entro', es: 'Saldar antes del' },
  done: { en: 'Done', fr: 'Terminé', 'pt-BR': 'Pronto', it: 'Fatto', es: 'Listo' },
  importTitle: { en: 'Import a bank statement', fr: 'Importer un relevé bancaire', 'pt-BR': 'Importar extrato bancário', it: 'Importa un estratto conto', es: 'Importar un extracto bancario' },
  importSubtitle: { en: 'Pick the file your bank gave you. Gild reads it on this phone; nothing is uploaded.', fr: 'Choisissez le fichier de votre banque. Gild le lit sur ce téléphone, rien n’est envoyé.', 'pt-BR': 'Escolha o arquivo do seu banco. O Gild lê no celular; nada é enviado.', it: 'Scegli il file della tua banca. Gild lo legge sul telefono, non viene caricato niente.', es: 'Elige el archivo de tu banco. Gild lo lee en el teléfono; no se sube nada.' },
  importFormats: { en: 'Bank of Ireland CSV · Revolut (Excel or PDF) · Avant PDF', fr: 'CSV Bank of Ireland · Revolut (Excel ou PDF) · PDF Avant', 'pt-BR': 'CSV do Bank of Ireland · Revolut (Excel ou PDF) · PDF da Avant', it: 'CSV Bank of Ireland · Revolut (Excel o PDF) · PDF Avant', es: 'CSV de Bank of Ireland · Revolut (Excel o PDF) · PDF de Avant' },
  importCard: { en: 'Credit card', fr: 'Carte de crédit', 'pt-BR': 'Cartão de crédito', it: 'Carta di credito', es: 'Tarjeta de crédito' },
  importChooseFile: { en: 'Choose a file', fr: 'Choisir un fichier', 'pt-BR': 'Escolher arquivo', it: 'Scegli un file', es: 'Elegir archivo' },
  importUnknownFile: { en: "Gild doesn't recognise this file. Use the Bank of Ireland CSV, a Revolut statement (Excel or PDF) or an Avant PDF.", fr: 'Gild ne reconnaît pas ce fichier. Utilisez le CSV Bank of Ireland, un relevé Revolut (Excel ou PDF) ou un PDF Avant.', 'pt-BR': 'O Gild não reconhece este arquivo. Use o CSV do Bank of Ireland, um extrato da Revolut (Excel ou PDF) ou um PDF da Avant.', it: 'Gild non riconosce questo file. Usa il CSV di Bank of Ireland, un estratto Revolut (Excel o PDF) o un PDF Avant.', es: 'Gild no reconoce este archivo. Usa el CSV de Bank of Ireland, un extracto de Revolut (Excel o PDF) o un PDF de Avant.' },
  importCouldNotRead: { en: "Gild couldn't read this file", fr: "Gild n'a pas pu lire ce fichier", 'pt-BR': 'O Gild não conseguiu ler este arquivo', it: 'Gild non è riuscito a leggere questo file', es: 'Gild no pudo leer este archivo' },
  importEmptyFile: { en: 'There are no transactions in this file.', fr: 'Ce fichier ne contient aucune transaction.', 'pt-BR': 'Este arquivo não tem transações.', it: 'Questo file non contiene transazioni.', es: 'Este archivo no tiene transacciones.' },
  importSavings: { en: 'Savings', fr: 'Épargne', 'pt-BR': 'Poupança', it: 'Risparmi', es: 'Ahorro' },
  importRows: { en: '{n} rows', fr: '{n} lignes', 'pt-BR': '{n} linhas', it: '{n} righe', es: '{n} filas' },
  importIntoAccount: { en: 'Into account', fr: 'Dans le compte', 'pt-BR': 'Na conta', it: 'Nel conto', es: 'En la cuenta' },
  importCheck: { en: 'Check it', fr: 'Vérifier', 'pt-BR': 'Verificar', it: 'Controlla', es: 'Revisar' },
  importOtherFile: { en: 'Choose another file', fr: 'Choisir un autre fichier', 'pt-BR': 'Escolher outro arquivo', it: 'Scegli un altro file', es: 'Elegir otro archivo' },
  importNew: { en: 'New', fr: 'Nouvelles', 'pt-BR': 'Novas', it: 'Nuove', es: 'Nuevas' },
  importAlreadyIn: { en: 'Already in', fr: 'Déjà là', 'pt-BR': 'Já estão', it: 'Già presenti', es: 'Ya están' },
  importTransfers: { en: 'Transfers', fr: 'Virements', 'pt-BR': 'Transferências', it: 'Trasferimenti', es: 'Transferencias' },
  importBalanceOk: { en: 'The bank says {bank} on {date}. After this, Gild shows {gild}. They match.', fr: 'La banque indique {bank} au {date}. Après l’import, Gild affiche {gild}. Ça correspond.', 'pt-BR': 'O banco mostra {bank} em {date}. Depois disso, o Gild mostra {gild}. Batem.', it: 'La banca indica {bank} al {date}. Dopo l’import Gild mostra {gild}. Coincidono.', es: 'El banco dice {bank} el {date}. Después, Gild muestra {gild}. Coinciden.' },
  importBalanceOff: { en: "The bank says {bank} on {date}, but Gild would show {gild}, {diff} apart. Something is missing or counted twice; check before adding.", fr: 'La banque indique {bank} au {date}, mais Gild afficherait {gild}, soit {diff} d’écart. Vérifiez avant d’ajouter.', 'pt-BR': 'O banco mostra {bank} em {date}, mas o Gild mostraria {gild}, diferença de {diff}. Confira antes de adicionar.', it: 'La banca indica {bank} al {date}, ma Gild mostrerebbe {gild}, {diff} di differenza. Controlla prima di aggiungere.', es: 'El banco dice {bank} el {date}, pero Gild mostraría {gild}, {diff} de diferencia. Revisa antes de añadir.' },
  importNoBalance: { en: "This file has no balance to check against, or it's from before this account's starting point.", fr: 'Ce fichier n’a pas de solde à comparer, ou il est antérieur au point de départ du compte.', 'pt-BR': 'Este arquivo não tem saldo para comparar, ou é anterior ao início da conta.', it: 'Questo file non ha un saldo da confrontare, o è precedente all’inizio del conto.', es: 'Este archivo no tiene saldo para comparar, o es anterior al inicio de la cuenta.' },
  importAlready: { en: 'Already in Gild · skipped', fr: 'Déjà dans Gild · ignorée', 'pt-BR': 'Já está no Gild · ignorada', it: 'Già in Gild · saltata', es: 'Ya está en Gild · omitida' },
  importForeign: { en: 'Another currency · left out', fr: 'Autre devise · ignorée', 'pt-BR': 'Outra moeda · deixada de fora', it: 'Altra valuta · esclusa', es: 'Otra moneda · omitida' },
  remGoalTitleHidden: { en: 'A savings goal is behind.', fr: 'Un objectif d’épargne prend du retard.', 'pt-BR': 'Uma meta de poupança está atrasada.', it: 'Un obiettivo di risparmio è in ritardo.', es: 'Una meta de ahorro va con retraso.' },
  importMirror: { en: 'Counted from the other account · skipped', fr: 'Comptée depuis l’autre compte · ignorée', 'pt-BR': 'Contada pela outra conta · ignorada', it: 'Contata dall’altro conto · saltata', es: 'Contada desde la otra cuenta · omitida' },
  importMarksPaid: { en: 'Marks {name} paid', fr: 'Marque {name} payée', 'pt-BR': 'Marca {name} como paga', it: 'Segna {name} pagata', es: 'Marca {name} pagada' },
  importTransfer: { en: 'Transfer between your accounts', fr: 'Virement entre vos comptes', 'pt-BR': 'Transferência entre suas contas', it: 'Trasferimento tra i tuoi conti', es: 'Transferencia entre tus cuentas' },
  importTransferTo: { en: 'Transfer to {name}', fr: 'Virement vers {name}', 'pt-BR': 'Transferência para {name}', it: 'Trasferimento a {name}', es: 'Transferencia a {name}' },
  importTransferFrom: { en: 'Transfer from {name}', fr: 'Virement depuis {name}', 'pt-BR': 'Transferência de {name}', it: 'Trasferimento da {name}', es: 'Transferencia desde {name}' },
  importLikeLastTime: { en: '{name} · like last time', fr: '{name} · comme la dernière fois', 'pt-BR': '{name} · como da última vez', it: '{name} · come l’ultima volta', es: '{name} · como la última vez' },
  importChooseCategory: { en: 'Choose a category', fr: 'Choisir une catégorie', 'pt-BR': 'Escolher categoria', it: 'Scegli una categoria', es: 'Elegir categoría' },
  importAddN: { en: 'Add {n} transactions', fr: 'Ajouter {n} transactions', 'pt-BR': 'Adicionar {n} transações', it: 'Aggiungi {n} transazioni', es: 'Añadir {n} transacciones' },
  importNothingNew: { en: 'Nothing new to add', fr: 'Rien de nouveau', 'pt-BR': 'Nada novo', it: 'Niente di nuovo', es: 'Nada nuevo' },
  importAdded: { en: 'Added {n} transactions', fr: '{n} transactions ajoutées', 'pt-BR': '{n} transações adicionadas', it: '{n} transazioni aggiunte', es: '{n} transacciones añadidas' },
  importBillsMarked: { en: '{n} bills marked paid', fr: '{n} factures marquées payées', 'pt-BR': '{n} contas marcadas como pagas', it: '{n} bollette segnate pagate', es: '{n} facturas marcadas como pagadas' },
  tripNotFound: { en: 'This trip is no longer in Tripsy.', fr: 'Ce voyage n’est plus dans Tripsy.', 'pt-BR': 'Esta viagem não está mais no Tripsy.', it: 'Questo viaggio non è più in Tripsy.', es: 'Este viaje ya no está en Tripsy.' },
  tripYourShare: { en: 'your share {pct}%', fr: 'votre part {pct} %', 'pt-BR': 'sua parte {pct}%', it: 'la tua quota {pct}%', es: 'tu parte {pct} %' },
  tripPaid: { en: 'Paid', fr: 'Payé', 'pt-BR': 'Pago', it: 'Pagato', es: 'Pagado' },
  tripBooked: { en: 'Booked, paid later', fr: 'Réservé, payé plus tard', 'pt-BR': 'Reservado, pago depois', it: 'Prenotato, si paga dopo', es: 'Reservado, se paga después' },
  tripToBook: { en: 'Still to book', fr: 'Encore à réserver', 'pt-BR': 'Ainda a reservar', it: 'Ancora da prenotare', es: 'Por reservar' },
  tripYou: { en: 'you {amount}', fr: 'vous {amount}', 'pt-BR': 'você {amount}', it: 'tu {amount}', es: 'tú {amount}' },
  tripYouAbout: { en: 'you ~{amount}', fr: 'vous ~{amount}', 'pt-BR': 'você ~{amount}', it: 'tu ~{amount}', es: 'tú ~{amount}' },
  tripLikely: { en: 'likely {amount}', fr: 'probablement {amount}', 'pt-BR': 'provável {amount}', it: 'probabile {amount}', es: 'probable {amount}' },
  tripYourStillToPay: { en: 'Your share still to pay', fr: 'Votre part restant à payer', 'pt-BR': 'Sua parte ainda a pagar', it: 'La tua quota ancora da pagare', es: 'Tu parte por pagar' },
  tripStillToPay: { en: 'Still to pay', fr: 'Reste à payer', 'pt-BR': 'Ainda a pagar', it: 'Ancora da pagare', es: 'Por pagar' },
  tripRange: { en: 'Range {low} – {high}', fr: 'Entre {low} et {high}', 'pt-BR': 'Entre {low} e {high}', it: 'Tra {low} e {high}', es: 'Entre {low} y {high}' },
  tripSaved: { en: 'saved {amount} so far', fr: '{amount} épargnés', 'pt-BR': '{amount} guardados até agora', it: '{amount} messi da parte finora', es: '{amount} ahorrados' },
  tripView: { en: 'View in Tripsy', fr: 'Voir dans Tripsy', 'pt-BR': 'Ver no Tripsy', it: 'Apri in Tripsy', es: 'Ver en Tripsy' },
  tripTargetFrom: { en: 'Target from Tripsy · updated {when}', fr: 'Objectif de Tripsy · mis à jour {when}', 'pt-BR': 'Meta do Tripsy · atualizada {when}', it: 'Obiettivo da Tripsy · aggiornato {when}', es: 'Meta de Tripsy · actualizada {when}' },
  tripsyIntro: { en: 'Paste the access key from Tripsy. It stays on this phone, never in a backup or in Gild’s code. Gild only reads your trips; it sends nothing back.', fr: 'Collez la clé d’accès de Tripsy. Elle reste sur ce téléphone. Gild lit vos voyages et n’envoie rien.', 'pt-BR': 'Cole a chave de acesso do Tripsy. Ela fica neste celular. O Gild só lê suas viagens e não envia nada.', it: 'Incolla la chiave di accesso di Tripsy. Resta su questo telefono. Gild legge i viaggi e non invia niente.', es: 'Pega la clave de acceso de Tripsy. Se queda en este teléfono. Gild solo lee tus viajes y no envía nada.' },
  tripsyKey: { en: 'Access key', fr: 'Clé d’accès', 'pt-BR': 'Chave de acesso', it: 'Chiave di accesso', es: 'Clave de acceso' },
  tripsyConnect: { en: 'Connect', fr: 'Connecter', 'pt-BR': 'Conectar', it: 'Collega', es: 'Conectar' },
  tripsyConnecting: { en: 'Checking…', fr: 'Vérification…', 'pt-BR': 'Verificando…', it: 'Controllo…', es: 'Comprobando…' },
  tripsyConnected: { en: 'Connected', fr: 'Connecté', 'pt-BR': 'Conectado', it: 'Collegato', es: 'Conectado' },
  tripsyTrips: { en: '{n} trips', fr: '{n} voyages', 'pt-BR': '{n} viagens', it: '{n} viaggi', es: '{n} viajes' },
  tripsyUpdated: { en: 'Updated {when}', fr: 'Mis à jour {when}', 'pt-BR': 'Atualizado {when}', it: 'Aggiornato {when}', es: 'Actualizado {when}' },
  tripsyRefresh: { en: 'Refresh now', fr: 'Actualiser', 'pt-BR': 'Atualizar agora', it: 'Aggiorna ora', es: 'Actualizar ahora' },
  tripsyDisconnect: { en: 'Disconnect', fr: 'Déconnecter', 'pt-BR': 'Desconectar', it: 'Scollega', es: 'Desconectar' },
  tripsyTripsTitle: { en: 'Trips', fr: 'Voyages', 'pt-BR': 'Viagens', it: 'Viaggi', es: 'Viajes' },
  tripsyStillToPay: { en: 'Your share still to pay {amount}', fr: 'Votre part restant à payer {amount}', 'pt-BR': 'Sua parte a pagar {amount}', it: 'La tua quota da pagare {amount}', es: 'Tu parte por pagar {amount}' },
  tripsyPaid: { en: 'Paid {amount}', fr: 'Payé {amount}', 'pt-BR': 'Pago {amount}', it: 'Pagato {amount}', es: 'Pagado {amount}' },
  tripsyPaidYours: { en: 'Paid {amount}, yours {mine}', fr: 'Payé {amount}, votre part {mine}', 'pt-BR': 'Pago {amount}, sua parte {mine}', it: 'Pagato {amount}, la tua quota {mine}', es: 'Pagado {amount}, tu parte {mine}' },
  tripsyNoCosts: { en: 'No costs', fr: 'Aucun coût', 'pt-BR': 'Sem custos', it: 'Nessun costo', es: 'Sin costes' },
  tripsyGoal: { en: 'Goal that follows this trip', fr: 'Objectif lié à ce voyage', 'pt-BR': 'Meta ligada a esta viagem', it: 'Obiettivo legato a questo viaggio', es: 'Meta ligada a este viaje' },
  tripsyNoGoal: { en: 'None', fr: 'Aucun', 'pt-BR': 'Nenhuma', it: 'Nessuno', es: 'Ninguna' },
  tripsyBadKey: { en: "Tripsy didn't accept that key. Copy it again and paste it here.", fr: 'Tripsy n’a pas accepté cette clé. Copiez-la à nouveau.', 'pt-BR': 'O Tripsy não aceitou essa chave. Copie de novo.', it: 'Tripsy non ha accettato la chiave. Copiala di nuovo.', es: 'Tripsy no aceptó esa clave. Cópiala otra vez.' },
  tripsyOffline: { en: "Couldn't reach Tripsy. Check your connection and try again.", fr: 'Impossible de joindre Tripsy. Vérifiez la connexion.', 'pt-BR': 'Não foi possível acessar o Tripsy. Verifique a conexão.', it: 'Tripsy non raggiungibile. Controlla la connessione.', es: 'No se pudo conectar con Tripsy. Revisa la conexión.' },
  tripsyFormat: { en: "Tripsy sent something Gild doesn't understand.", fr: 'Tripsy a envoyé quelque chose que Gild ne comprend pas.', 'pt-BR': 'O Tripsy enviou algo que o Gild não entende.', it: 'Tripsy ha inviato qualcosa che Gild non capisce.', es: 'Tripsy envió algo que Gild no entiende.' },
  today: { en: 'Today', fr: "Aujourd'hui", 'pt-BR': 'Hoje', it: 'Oggi', es: 'Hoy' },
  applePayOne: { en: '1 Apple Pay payment to check', fr: '1 paiement Apple Pay à vérifier', 'pt-BR': '1 pagamento Apple Pay para conferir', it: '1 pagamento Apple Pay da controllare', es: '1 pago con Apple Pay por revisar' },
  applePayMany: { en: '{n} Apple Pay payments to check', fr: '{n} paiements Apple Pay à vérifier', 'pt-BR': '{n} pagamentos Apple Pay para conferir', it: '{n} pagamenti Apple Pay da controllare', es: '{n} pagos con Apple Pay por revisar' },
  applePayAddAll: { en: 'Add all {n}', fr: 'Tout ajouter ({n})', 'pt-BR': 'Adicionar todos ({n})', it: 'Aggiungi tutti ({n})', es: 'Añadir los {n}' },
  applePayAddOne: { en: 'Add it', fr: 'Ajouter', 'pt-BR': 'Adicionar', it: 'Aggiungi', es: 'Añadir' },
  applePayDismiss: { en: 'Not this one', fr: 'Ignorer', 'pt-BR': 'Ignorar', it: 'Ignora', es: 'Descartar' },
  applePayForeign: { en: 'In {currency}: add it from the statement', fr: 'En {currency} : à ajouter via le relevé', 'pt-BR': 'Em {currency}: adicione pelo extrato', it: 'In {currency}: aggiungilo dall’estratto', es: 'En {currency}: añádelo desde el extracto' },
  applePayStep1: { en: 'Open <b>Shortcuts</b> → <b>Automation</b> → <b>+</b> → <b>Transaction</b>.', fr: 'Ouvrez <b>Raccourcis</b> → <b>Automatisation</b> → <b>+</b> → <b>Transaction</b>.', 'pt-BR': 'Abra <b>Atalhos</b> → <b>Automação</b> → <b>+</b> → <b>Transação</b>.', it: 'Apri <b>Comandi</b> → <b>Automazione</b> → <b>+</b> → <b>Transazione</b>.', es: 'Abre <b>Atajos</b> → <b>Automatización</b> → <b>+</b> → <b>Transacción</b>.' },
  applePayStep2: { en: 'Pick the cards to watch (your BOI and Revolut ones), choose <b>Run Immediately</b>, then <b>Next</b>.', fr: 'Choisissez les cartes à suivre, puis <b>Exécuter immédiatement</b> et <b>Suivant</b>.', 'pt-BR': 'Escolha os cartões, <b>Executar Imediatamente</b> e <b>Seguinte</b>.', it: 'Scegli le carte, <b>Esegui subito</b> e <b>Avanti</b>.', es: 'Elige las tarjetas, <b>Ejecutar inmediatamente</b> y <b>Siguiente</b>.' },
  applePayStep3: { en: 'Add the action <b>Log Apple Pay in GILD</b>. Set Amount, Merchant and Card to the <b>Shortcut Input</b> values.', fr: 'Ajoutez l’action <b>Log Apple Pay in GILD</b> et reliez Montant, Commerçant et Carte à l’<b>entrée du raccourci</b>.', 'pt-BR': 'Adicione a ação <b>Log Apple Pay in GILD</b> e ligue Valor, Comerciante e Cartão à <b>Entrada do Atalho</b>.', it: 'Aggiungi l’azione <b>Log Apple Pay in GILD</b> e collega Importo, Esercente e Carta all’<b>input del comando</b>.', es: 'Añade la acción <b>Log Apple Pay in GILD</b> y enlaza Importe, Comercio y Tarjeta a la <b>entrada del atajo</b>.' },
  applePayStep4: { en: 'Tap <b>Done</b>. Pay for something small to test it: it shows up on the dashboard.', fr: 'Touchez <b>OK</b>. Testez avec un petit achat : il apparaît sur le tableau de bord.', 'pt-BR': 'Toque em <b>OK</b>. Teste com uma compra pequena: aparece no painel.', it: 'Tocca <b>Fine</b>. Prova con un piccolo acquisto: compare nella dashboard.', es: 'Pulsa <b>OK</b>. Prueba con una compra pequeña: aparece en el panel.' },
  applePayOnlyApplePay: { en: 'This only sees Apple Pay. Card taps that aren’t Apple Pay, online orders and direct debits come in through the statement import.', fr: 'Seul Apple Pay est vu. Le reste arrive via l’import de relevé.', 'pt-BR': 'Só o Apple Pay aparece. O resto entra pela importação do extrato.', it: 'Vede solo Apple Pay. Il resto arriva con l’import dell’estratto.', es: 'Solo ve Apple Pay. Lo demás entra con la importación del extracto.' },
  applePayCards: { en: 'Which card is which account', fr: 'Quelle carte pour quel compte', 'pt-BR': 'Qual cartão é qual conta', it: 'Quale carta per quale conto', es: 'Qué tarjeta es qué cuenta' },
  applePayLast: { en: 'Last received: {when} · {merchant} {amount}', fr: 'Dernier reçu : {when} · {merchant} {amount}', 'pt-BR': 'Último recebido: {when} · {merchant} {amount}', it: 'Ultimo ricevuto: {when} · {merchant} {amount}', es: 'Último recibido: {when} · {merchant} {amount}' },
  applePayNoneYet: { en: 'Nothing received yet.', fr: 'Rien reçu pour l’instant.', 'pt-BR': 'Nada recebido ainda.', it: 'Ancora niente ricevuto.', es: 'Aún no ha llegado nada.' },
  navBalances: { en: 'Balances', fr: 'Comptes', 'pt-BR': 'Saldos', it: 'Conti', es: 'Cuentas' },
  navScan: { en: 'Scan', fr: 'Scanner', 'pt-BR': 'Escanear', it: 'Scansiona', es: 'Escanear' },
  navSettings: { en: 'Settings', fr: 'Réglages', 'pt-BR': 'Configurações', it: 'Impostazioni', es: 'Ajustes' },

  // Dashboard
  overview: { en: 'Overview', fr: 'Aperçu', 'pt-BR': 'Visão geral', it: 'Panoramica', es: 'Resumen' },
  income: { en: 'Income', fr: 'Revenus', 'pt-BR': 'Renda', it: 'Entrate', es: 'Ingresos' },
  spent: { en: 'Spent', fr: 'Dépensé', 'pt-BR': 'Gasto', it: 'Speso', es: 'Gastado' },
  left: { en: 'Left', fr: 'Restant', 'pt-BR': 'Restante', it: 'Rimanente', es: 'Restante' },
  ofIncomeSpent: { en: 'of income spent', fr: 'des revenus dépensés', 'pt-BR': 'da renda gasta', it: 'del reddito speso', es: 'de ingresos gastado' },
  ofBudgetUsed: { en: 'of budget used', fr: 'du budget utilisé', 'pt-BR': 'do orçamento utilizado', it: 'del budget utilizzato', es: 'del presupuesto utilizado' },
  categories: { en: 'Categories', fr: 'Catégories', 'pt-BR': 'Categorias', it: 'Categorie', es: 'Categorías' },
  addTransaction: { en: 'Add transaction', fr: 'Ajouter une transaction', 'pt-BR': 'Adicionar transação', it: 'Aggiungi transazione', es: 'Añadir transacción' },
  previousMonth: { en: 'Previous month', fr: 'Mois précédent', 'pt-BR': 'Mês anterior', it: 'Mese precedente', es: 'Mes anterior' },
  nextMonth: { en: 'Next month', fr: 'Mois suivant', 'pt-BR': 'Próximo mês', it: 'Mese successivo', es: 'Mes siguiente' },

  // Add / Edit transaction
  editTransaction: { en: 'Edit transaction', fr: 'Modifier la transaction', 'pt-BR': 'Editar transação', it: 'Modifica transazione', es: 'Editar transacción' },
  expense: { en: 'Expense', fr: 'Dépense', 'pt-BR': 'Despesa', it: 'Spesa', es: 'Gasto' },
  amount: { en: 'Amount', fr: 'Montant', 'pt-BR': 'Valor', it: 'Importo', es: 'Monto' },
  category: { en: 'Category', fr: 'Catégorie', 'pt-BR': 'Categoria', it: 'Categoria', es: 'Categoría' },
  date: { en: 'Date', fr: 'Date', 'pt-BR': 'Data', it: 'Data', es: 'Fecha' },
  noteOptional: { en: 'Note (optional)', fr: 'Note (facultatif)', 'pt-BR': 'Nota (opcional)', it: 'Nota (facoltativo)', es: 'Nota (opcional)' },
  notePlaceholder: { en: 'Weekly shop', fr: 'Courses de la semaine', 'pt-BR': 'Compras da semana', it: 'Spesa settimanale', es: 'Compra semanal' },
  saveTransaction: { en: 'Save transaction', fr: 'Enregistrer la transaction', 'pt-BR': 'Salvar transação', it: 'Salva transazione', es: 'Guardar transacción' },
  deleteTransaction: { en: 'Delete transaction', fr: 'Supprimer la transaction', 'pt-BR': 'Excluir transação', it: 'Elimina transazione', es: 'Eliminar transacción' },
  save: { en: 'Save', fr: 'Enregistrer', 'pt-BR': 'Salvar', it: 'Salva', es: 'Guardar' },
  next: { en: 'Next', fr: 'Suivant', 'pt-BR': 'Próximo', it: 'Avanti', es: 'Siguiente' },
  enterValidAmount: { en: 'Enter a valid amount', fr: 'Entrez un montant valide', 'pt-BR': 'Insira um valor válido', it: 'Inserisci un importo valido', es: 'Introduce un importe válido' },
  enterValidDate: { en: "Pick a date", fr: "Choisissez une date", "pt-BR": "Escolha uma data", it: "Scegli una data", es: "Elige una fecha" },
  noDate: { en: "No date", fr: "Sans date", "pt-BR": "Sem data", it: "Senza data", es: "Sin fecha" },
  chooseCategory: { en: 'Choose a category', fr: 'Choisissez une catégorie', 'pt-BR': 'Escolha uma categoria', it: 'Scegli una categoria', es: 'Elige una categoría' },

  // Activity
  thisMonth: { en: 'This month', fr: 'Ce mois-ci', 'pt-BR': 'Este mês', it: 'Questo mese', es: 'Este mes' },
  allTime: { en: 'All time', fr: 'Depuis toujours', 'pt-BR': 'Todo o período', it: 'Sempre', es: 'Todo el tiempo' },
  all: { en: 'All', fr: 'Tout', 'pt-BR': 'Tudo', it: 'Tutto', es: 'Todo' },
  clearFilter: { en: 'Clear filter', fr: 'Effacer le filtre', 'pt-BR': 'Limpar filtro', it: 'Cancella filtro', es: 'Borrar filtro' },
  noTransactionsHere: { en: 'No transactions here.', fr: 'Aucune transaction ici.', 'pt-BR': 'Nenhuma transação aqui.', it: 'Nessuna transazione qui.', es: 'No hay transacciones aquí.' },
  confirmDeleteTransaction: { en: 'Delete this transaction?', fr: 'Supprimer cette transaction ?', 'pt-BR': 'Excluir esta transação?', it: 'Eliminare questa transazione?', es: '¿Eliminar esta transacción?' },
  transactionDeleted: { en: 'Transaction deleted', fr: 'Transaction supprimée', 'pt-BR': 'Transação excluída', it: 'Transazione eliminata', es: 'Transacción eliminada' },
  billPayment: { en: 'Bill payment', fr: 'Paiement de facture', 'pt-BR': 'Pagamento de conta', it: 'Pagamento bolletta', es: 'Pago de factura' },
  uncategorized: { en: 'Uncategorized', fr: 'Sans catégorie', 'pt-BR': 'Sem categoria', it: 'Senza categoria', es: 'Sin categoría' },

  // Bills
  stillDue: { en: 'Still due', fr: 'Encore dû', 'pt-BR': 'Ainda pendente', it: 'Ancora da pagare', es: 'Aún pendiente' },
  totalMonthly: { en: 'Total monthly', fr: 'Total mensuel', 'pt-BR': 'Total mensal', it: 'Totale mensile', es: 'Total mensual' },
  bills: { en: 'Bills', fr: 'Factures', 'pt-BR': 'Contas', it: 'Bollette', es: 'Facturas' },
  addBill: { en: 'Add bill', fr: 'Ajouter une facture', 'pt-BR': 'Adicionar conta', it: 'Aggiungi bolletta', es: 'Añadir factura' },
  markPaid: { en: 'Mark paid', fr: 'Marquer payé', 'pt-BR': 'Marcar como pago', it: 'Segna come pagato', es: 'Marcar como pagado' },
  undo: { en: 'Undo', fr: 'Annuler', 'pt-BR': 'Desfazer', it: 'Annulla', es: 'Deshacer' },
  paid: { en: 'Paid', fr: 'Payé', 'pt-BR': 'Pago', it: 'Pagato', es: 'Pagado' },
  dueThe: { en: 'Due the', fr: 'Échéance le', 'pt-BR': 'Vence dia', it: 'Scade il', es: 'Vence el' },
  noBillsYet: { en: 'No bills yet. Add your recurring fixed expenses.', fr: "Aucune facture pour l'instant. Ajoutez vos dépenses fixes récurrentes.", 'pt-BR': 'Nenhuma conta ainda. Adicione suas despesas fixas recorrentes.', it: 'Nessuna bolletta ancora. Aggiungi le tue spese fisse ricorrenti.', es: 'Aún no hay facturas. Añade tus gastos fijos recurrentes.' },
  confirmDeleteBill: { en: 'Remove this bill entirely? This deletes the recurring bill.', fr: 'Supprimer entièrement cette facture ? Cela supprime la facture récurrente.', 'pt-BR': 'Remover esta conta completamente? Isso exclui a conta recorrente.', it: 'Rimuovere completamente questa bolletta? Questo elimina la bolletta ricorrente.', es: '¿Eliminar esta factura por completo? Esto elimina la factura recurrente.' },
  billName: { en: 'Name', fr: 'Nom', 'pt-BR': 'Nome', it: 'Nome', es: 'Nombre' },
  dueDayOfMonth: { en: 'Due day of month', fr: "Jour d'échéance du mois", 'pt-BR': 'Dia de vencimento do mês', it: 'Giorno di scadenza del mese', es: 'Día de vencimiento del mes' },
  billNamePlaceholder: { en: 'Rent', fr: 'Loyer', 'pt-BR': 'Aluguel', it: 'Affitto', es: 'Alquiler' },
  saveBill: { en: 'Save bill', fr: 'Enregistrer la facture', 'pt-BR': 'Salvar conta', it: 'Salva bolletta', es: 'Guardar factura' },
  billsRecurNote: { en: "Bills repeat every month, so this recurs automatically, no need to re-add it next month.", fr: 'Les factures se répètent chaque mois, donc cela revient automatiquement, pas besoin de la rajouter le mois prochain.', 'pt-BR': 'As contas se repetem todo mês, então isso recorre automaticamente, sem precisar adicionar de novo no próximo mês.', it: 'Le bollette si ripetono ogni mese, quindi questa ricorre automaticamente, non serve riaggiungerla il mese prossimo.', es: 'Las facturas se repiten cada mes, así que esto se repite automáticamente, no hace falta añadirla de nuevo el próximo mes.' },

  // Balances
  debt: { en: 'Debt', fr: 'Dette', 'pt-BR': 'Dívida', it: 'Debito', es: 'Deuda' },
  savings: { en: 'Savings', fr: 'Épargne', 'pt-BR': 'Poupança', it: 'Risparmi', es: 'Ahorros' },
  owedToYou: { en: 'Owed to you', fr: 'On vous doit', 'pt-BR': 'Devem a você', it: 'Ti devono', es: 'Te deben' },
  accounts: { en: 'Accounts', fr: 'Comptes', 'pt-BR': 'Contas', it: 'Conti', es: 'Cuentas' },
  addAccount: { en: 'Add account', fr: 'Ajouter un compte', 'pt-BR': 'Adicionar conta', it: 'Aggiungi conto', es: 'Añadir cuenta' },
  updateBalance: { en: 'Update balance', fr: 'Mettre à jour le solde', 'pt-BR': 'Atualizar saldo', it: 'Aggiorna saldo', es: 'Actualizar saldo' },
  logRepayment: { en: 'Log repayment', fr: 'Enregistrer un remboursement', 'pt-BR': 'Registrar pagamento', it: 'Registra un rimborso', es: 'Registrar un pago' },
  theirName: { en: 'Their name', fr: 'Son nom', 'pt-BR': 'Nome da pessoa', it: 'Il suo nome', es: 'Su nombre' },
  type: { en: 'Type', fr: 'Type', 'pt-BR': 'Tipo', it: 'Tipo', es: 'Tipo' },
  currentBalance: { en: 'Current balance', fr: 'Solde actuel', 'pt-BR': 'Saldo atual', it: 'Saldo attuale', es: 'Saldo actual' },
  amountTheyOweYou: { en: 'Amount they owe you', fr: 'Montant qu\'ils vous doivent', 'pt-BR': 'Valor que devem a você', it: 'Importo che ti devono', es: 'Importe que te deben' },
  sinceLastUpdate: { en: 'since last update', fr: 'depuis la dernière mise à jour', 'pt-BR': 'desde a última atualização', it: "dall'ultimo aggiornamento", es: 'desde la última actualización' },
  repaymentLabel: { en: 'Is someone paying you back?', fr: "Est-ce qu'on vous rembourse ?", 'pt-BR': 'Alguém está te pagando de volta?', it: 'Qualcuno ti sta restituendo dei soldi?', es: '¿Alguien te está devolviendo dinero?' },
  notARepayment: { en: 'No — regular income', fr: 'Non — revenu normal', 'pt-BR': 'Não — renda normal', it: 'No — entrata normale', es: 'No — ingreso normal' },
  stillOwed: { en: 'still owed', fr: 'encore dû', 'pt-BR': 'ainda devido', it: 'ancora dovuto', es: 'aún pendiente' },
  settledUp: { en: '— settled up', fr: '— soldé', 'pt-BR': '— quitado', it: '— saldato', es: '— liquidado' },
  amountRepaid: { en: 'Amount repaid', fr: 'Montant remboursé', 'pt-BR': 'Valor pago de volta', it: 'Importo restituito', es: 'Importe devuelto' },
  logPayment: { en: 'Log payment', fr: 'Enregistrer un paiement', 'pt-BR': 'Registrar pagamento', it: 'Registra pagamento', es: 'Registrar pago' },
  addToSavings: { en: 'Add to savings', fr: 'Ajouter à l\'épargne', 'pt-BR': 'Adicionar à poupança', it: 'Aggiungi ai risparmi', es: 'Añadir a ahorros' },
  amountPaid: { en: 'Amount paid', fr: 'Montant payé', 'pt-BR': 'Valor pago', it: 'Importo pagato', es: 'Importe pagado' },
  amountAdded: { en: 'Amount added', fr: 'Montant ajouté', 'pt-BR': 'Valor adicionado', it: 'Importo aggiunto', es: 'Importe añadido' },
  alsoLogAsExpense: { en: 'Also add this as an expense', fr: 'Ajouter aussi comme dépense', 'pt-BR': 'Também adicionar como despesa', it: 'Aggiungi anche come spesa', es: 'Añadir también como gasto' },
  savedLabel: { en: 'saved', fr: 'épargné', 'pt-BR': 'guardado', it: 'risparmiato', es: 'ahorrado' },
  fromAccountPayment: { en: 'Payment', fr: 'Paiement', 'pt-BR': 'Pagamento', it: 'Pagamento', es: 'Pago' },
  alsoLogAsIncome: { en: 'Also add this as income', fr: 'Ajouter aussi comme revenu', 'pt-BR': 'Também adicionar como renda', it: 'Aggiungi anche come entrata', es: 'Añadir también como ingreso' },
  backupNotGild: { en: 'This file does not look like a GILD backup.', fr: "Ce fichier ne ressemble pas à une sauvegarde GILD.", 'pt-BR': 'Este arquivo não parece ser um backup do GILD.', it: 'Questo file non sembra un backup di GILD.', es: 'Este archivo no parece una copia de seguridad de GILD.' },
  backupNoData: { en: 'This file has no recognizable GILD data in it.', fr: "Ce fichier ne contient aucune donnée GILD reconnaissable.", 'pt-BR': 'Este arquivo não contém dados do GILD reconhecíveis.', it: 'Questo file non contiene dati GILD riconoscibili.', es: 'Este archivo no contiene datos de GILD reconocibles.' },
  backupOlderVersion: { en: 'No version tag found — this looks like an older backup and will be converted automatically.', fr: "Aucune version trouvée — cette sauvegarde semble plus ancienne et sera convertie automatiquement.", 'pt-BR': 'Nenhuma versão encontrada — este backup parece antigo e será convertido automaticamente.', it: 'Nessuna versione trovata — sembra un backup più vecchio e verrà convertito automaticamente.', es: 'No se encontró versión — parece una copia antigua y se convertirá automáticamente.' },
  backupNewerVersion: { en: 'This backup was made with a newer version of the app than this one. Some data may not restore correctly.', fr: "Cette sauvegarde a été créée avec une version plus récente de l'application. Certaines données pourraient ne pas être restaurées correctement.", 'pt-BR': 'Este backup foi feito com uma versão mais nova do app. Alguns dados podem não ser restaurados corretamente.', it: 'Questo backup è stato creato con una versione più recente dell\'app. Alcuni dati potrebbero non essere ripristinati correttamente.', es: 'Esta copia se hizo con una versión más nueva de la app. Algunos datos podrían no restaurarse correctamente.' },
  fromRepayment: { en: 'Repayment', fr: 'Remboursement', 'pt-BR': 'Pagamento de volta', it: 'Rimborso', es: 'Devolución' },
  vsLastMonth: { en: 'vs last month', fr: 'vs le mois dernier', 'pt-BR': 'vs mês passado', it: 'vs mese scorso', es: 'vs el mes pasado' },
  searchTransactions: { en: 'Search notes...', fr: 'Rechercher des notes...', 'pt-BR': 'Buscar notas...', it: 'Cerca note...', es: 'Buscar notas...' },
  spendTrend: { en: 'Last 3 months', fr: 'Les 3 derniers mois', 'pt-BR': 'Últimos 3 meses', it: 'Ultimi 3 mesi', es: 'Últimos 3 meses' },
  categoryBreakdown: { en: 'Category breakdown', fr: 'Répartition par catégorie', 'pt-BR': 'Detalhamento por categoria', it: 'Ripartizione per categoria', es: 'Desglose por categoría' },
  categorySingular: { en: 'category', fr: 'catégorie', 'pt-BR': 'categoria', it: 'categoria', es: 'categoría' },
  categoriesPlural: { en: 'categories', fr: 'catégories', 'pt-BR': 'categorias', it: 'categorie', es: 'categorías' },
  noAccountsYet: { en: 'No accounts yet. Add a loan, savings pot, or money someone owes you.', fr: "Aucun compte pour l'instant. Ajoutez un prêt, une épargne, ou de l'argent qu'on vous doit.", 'pt-BR': 'Nenhuma conta ainda. Adicione um empréstimo, poupança, ou dinheiro que alguém te deve.', it: 'Nessun conto ancora. Aggiungi un prestito, un fondo risparmio, o denaro che qualcuno ti deve.', es: 'Aún no hay cuentas. Añade un préstamo, un fondo de ahorro, o dinero que alguien te debe.' },
  saveAccount: { en: 'Save account', fr: 'Enregistrer le compte', 'pt-BR': 'Salvar conta', it: 'Salva conto', es: 'Guardar cuenta' },

  // Scan
  scanTitle: { en: 'Scan a screenshot', fr: 'Scanner une capture', 'pt-BR': 'Escanear uma captura', it: 'Scansiona uno screenshot', es: 'Escanear una captura' },
  scanSubtitle: { en: 'Upload a payment notification or receipt screenshot. Text is read on your device, nothing is sent anywhere.', fr: 'Téléchargez une capture de notification de paiement ou de reçu. Le texte est lu sur votre appareil, rien n\'est envoyé ailleurs.', 'pt-BR': 'Envie uma captura de notificação de pagamento ou recibo. O texto é lido no seu aparelho, nada é enviado a lugar nenhum.', it: 'Carica uno screenshot di notifica di pagamento o scontrino. Il testo viene letto sul tuo dispositivo, nulla viene inviato altrove.', es: 'Sube una captura de notificación de pago o recibo. El texto se lee en tu dispositivo, nada se envía a ningún sitio.' },
  chooseScreenshot: { en: 'Choose screenshot', fr: 'Choisir une capture', 'pt-BR': 'Escolher captura', it: 'Scegli screenshot', es: 'Elegir captura' },
  readingScreenshot: { en: 'Reading screenshot', fr: "Lecture de la capture", 'pt-BR': 'Lendo a captura', it: 'Lettura dello screenshot', es: 'Leyendo la captura' },
  tryAnother: { en: 'Try another screenshot', fr: 'Essayer une autre capture', 'pt-BR': 'Tentar outra captura', it: 'Prova un altro screenshot', es: 'Probar otra captura' },
  confirmTransaction: { en: 'Confirm transaction', fr: 'Confirmer la transaction', 'pt-BR': 'Confirmar transação', it: 'Conferma transazione', es: 'Confirmar transacción' },
  confirmSubtitle: { en: 'Detected from screenshot, check these before saving', fr: 'Détecté depuis la capture, vérifiez avant d\'enregistrer', 'pt-BR': 'Detectado a partir da captura, confira antes de salvar', it: 'Rilevato dallo screenshot, controlla prima di salvare', es: 'Detectado en la captura, revisa antes de guardar' },
  merchant: { en: 'Merchant', fr: 'Commerçant', 'pt-BR': 'Estabelecimento', it: 'Commerciante', es: 'Comercio' },
  discard: { en: 'Discard', fr: 'Ignorer', 'pt-BR': 'Descartar', it: 'Scarta', es: 'Descartar' },
  confirm: { en: 'Confirm', fr: 'Confirmer', 'pt-BR': 'Confirmar', it: 'Conferma', es: 'Confirmar' },
  couldNotRead: { en: 'Could not read that screenshot. Try another one.', fr: "Impossible de lire cette capture. Essayez-en une autre.", 'pt-BR': 'Não foi possível ler essa captura. Tente outra.', it: 'Impossibile leggere questo screenshot. Provane un altro.', es: 'No se pudo leer esa captura. Prueba con otra.' },
  rawRecognizedText: { en: 'Raw recognized text', fr: 'Texte brut reconnu', 'pt-BR': 'Texto reconhecido bruto', it: 'Testo grezzo riconosciuto', es: 'Texto reconocido sin procesar' },
  scanInstead: { en: 'Scan', fr: 'Scanner', 'pt-BR': 'Escanear', it: 'Scansiona', es: 'Escanear' },
  scanMultipleHint: { en: 'You can pick several at once.', fr: 'Vous pouvez en choisir plusieurs à la fois.', 'pt-BR': 'Você pode escolher várias de uma vez.', it: 'Puoi selezionarne più di una alla volta.', es: 'Puedes elegir varias a la vez.' },
  receiptsFound: { en: 'found', fr: 'trouvés', 'pt-BR': 'encontrados', it: 'trovati', es: 'encontrados' },
  confirmTransactions: { en: 'Confirm transactions', fr: 'Confirmer les transactions', 'pt-BR': 'Confirmar transações', it: 'Conferma transazioni', es: 'Confirmar transacciones' },
  confirmSubtitlePlural: { en: 'Detected from your screenshots, check these before saving', fr: 'Détecté depuis vos captures, vérifiez avant d\'enregistrer', 'pt-BR': 'Detectado nas suas capturas, confira antes de salvar', it: 'Rilevato dai tuoi screenshot, controlla prima di salvare', es: 'Detectado en tus capturas, revisa antes de guardar' },
  possibleDuplicate: { en: 'possible duplicate', fr: 'doublon possible', 'pt-BR': 'possível duplicata', it: 'possibile duplicato', es: 'posible duplicado' },
  addMoreScreenshots: { en: 'Add more screenshots', fr: 'Ajouter des captures', 'pt-BR': 'Adicionar mais capturas', it: 'Aggiungi altri screenshot', es: 'Añadir más capturas' },
  learnedFromHistory: { en: 'from your history', fr: 'depuis votre historique', 'pt-BR': 'do seu histórico', it: 'dalla tua cronologia', es: 'de tu historial' },
  rememberedShop: { en: 'remembered', fr: 'mémorisé', 'pt-BR': 'memorizado', it: 'memorizzato', es: 'recordado' },
  unclearScan: { en: 'unclear scan — check', fr: 'scan peu net — vérifiez', 'pt-BR': 'leitura ruim — confira', it: 'scansione poco chiara — controlla', es: 'lectura poco clara — revisa' },

  // Settings
  settingsTitle: { en: 'Settings', fr: 'Réglages', 'pt-BR': 'Configurações', it: 'Impostazioni', es: 'Ajustes' },
  currency: { en: 'Currency', fr: 'Devise', 'pt-BR': 'Moeda', it: 'Valuta', es: 'Moneda' },
  language: { en: 'Language', fr: 'Langue', 'pt-BR': 'Idioma', it: 'Lingua', es: 'Idioma' },
  expenseCategories: { en: 'Expense categories', fr: 'Catégories de dépenses', 'pt-BR': 'Categorias de despesas', it: 'Categorie di spesa', es: 'Categorías de gastos' },
  incomeCategories: { en: 'Income categories', fr: 'Catégories de revenus', 'pt-BR': 'Categorias de renda', it: 'Categorie di reddito', es: 'Categorías de ingresos' },
  newCategoryName: { en: 'New category name', fr: 'Nom de la nouvelle catégorie', 'pt-BR': 'Nome da nova categoria', it: 'Nome nuova categoria', es: 'Nombre de la nueva categoría' },
  icon: { en: 'Icon', fr: 'Icône', 'pt-BR': 'Ícone', it: 'Icona', es: 'Icono' },
  addCategory: { en: 'Add category', fr: 'Ajouter une catégorie', 'pt-BR': 'Adicionar categoria', it: 'Aggiungi categoria', es: 'Añadir categoría' },
  noMonthlyLimit: { en: 'No monthly limit', fr: 'Aucune limite mensuelle', 'pt-BR': 'Sem limite mensal', it: 'Nessun limite mensile', es: 'Sin límite mensual' },
  rolloverLabel: { en: 'Roll over unused budget to next month', fr: 'Reporter le budget non utilisé au mois suivant', 'pt-BR': 'Transferir orçamento não usado para o próximo mês', it: 'Riporta il budget non utilizzato al mese successivo', es: 'Trasladar el presupuesto sin usar al mes siguiente' },
  backup: { en: 'Backup', fr: 'Sauvegarde', 'pt-BR': 'Backup', it: 'Backup', es: 'Copia de seguridad' },
  backupNote: { en: "Your data lives only on this device. Export a backup file before switching phones or clearing browser data, and restore it the same way afterwards.", fr: "Vos données ne vivent que sur cet appareil. Exportez un fichier de sauvegarde avant de changer de téléphone ou d'effacer les données du navigateur, et restaurez-le de la même façon ensuite.", 'pt-BR': 'Seus dados existem apenas neste aparelho. Exporte um arquivo de backup antes de trocar de celular ou limpar os dados do navegador, e restaure da mesma forma depois.', it: 'I tuoi dati vivono solo su questo dispositivo. Esporta un file di backup prima di cambiare telefono o cancellare i dati del browser, e ripristinalo allo stesso modo in seguito.', es: 'Tus datos viven solo en este dispositivo. Exporta un archivo de copia de seguridad antes de cambiar de teléfono o borrar los datos del navegador, y restáuralo de la misma forma después.' },
  exportBackup: { en: 'Export backup', fr: 'Exporter la sauvegarde', 'pt-BR': 'Exportar backup', it: 'Esporta backup', es: 'Exportar copia' },
  restoreBackup: { en: 'Restore backup', fr: 'Restaurer la sauvegarde', 'pt-BR': 'Restaurar backup', it: 'Ripristina backup', es: 'Restaurar copia' },
  backupRestored: { en: 'Backup restored', fr: 'Sauvegarde restaurée', 'pt-BR': 'Backup restaurado', it: 'Backup ripristinato', es: 'Copia restaurada' },
  backupSaveFailed: { en: 'Could not save the backup file, so nothing was changed', fr: "Impossible d'enregistrer le fichier de sauvegarde, rien n'a donc été modifié", 'pt-BR': 'Não foi possível salvar o arquivo de backup, então nada foi alterado', it: 'Impossibile salvare il file di backup, quindi non è stato modificato nulla', es: 'No se pudo guardar el archivo de copia, así que no se cambió nada' },
  couldNotReadBackup: { en: 'Could not read that backup file', fr: 'Impossible de lire ce fichier de sauvegarde', 'pt-BR': 'Não foi possível ler o arquivo de backup', it: 'Impossibile leggere il file di backup', es: 'No se pudo leer el archivo de copia' },
  importTransactionsTitle: { en: 'Import transactions', fr: 'Importer des transactions', 'pt-BR': 'Importar transações', it: 'Importa transazioni', es: 'Importar transacciones' },
  importTransactionsNote: { en: "Adds transactions on top of what's already here, unlike Restore backup this never overwrites your existing data. Use this for a batch pulled from a bank statement or screenshots.", fr: "Ajoute des transactions à celles déjà présentes, contrairement à Restaurer la sauvegarde cela n'écrase jamais vos données existantes. À utiliser pour un lot provenant d'un relevé bancaire ou de captures.", 'pt-BR': 'Adiciona transações às que já existem, ao contrário de Restaurar backup isso nunca sobrescreve seus dados existentes. Use para um lote de um extrato bancário ou capturas.', it: 'Aggiunge transazioni a quelle già presenti, a differenza di Ripristina backup questo non sovrascrive mai i tuoi dati esistenti. Usalo per un lotto da un estratto conto o screenshot.', es: 'Añade transacciones a las que ya existen, a diferencia de Restaurar copia esto nunca sobrescribe tus datos existentes. Úsalo para un lote de un extracto bancario o capturas.' },
  addedTransactions: { en: 'Added', fr: 'Ajouté', 'pt-BR': 'Adicionadas', it: 'Aggiunte', es: 'Añadidas' },
  couldNotReadFile: { en: 'Could not read that file', fr: 'Impossible de lire ce fichier', 'pt-BR': 'Não foi possível ler o arquivo', it: 'Impossibile leggere il file', es: 'No se pudo leer el archivo' },
  restorePreviewTitle: { en: "What's in this backup", fr: 'Contenu de cette sauvegarde', 'pt-BR': 'O que tem neste backup', it: 'Cosa contiene questo backup', es: 'Qué contiene esta copia' },
  restoreSafetyNote: { en: 'A backup of your current data downloads automatically before this replaces anything.', fr: 'Une sauvegarde de vos données actuelles se télécharge automatiquement avant que ceci ne remplace quoi que ce soit.', 'pt-BR': 'Um backup dos seus dados atuais é baixado automaticamente antes que isso substitua qualquer coisa.', it: 'Un backup dei tuoi dati attuali viene scaricato automaticamente prima che questo sostituisca qualcosa.', es: 'Se descarga automáticamente una copia de tus datos actuales antes de que esto reemplace nada.' },
  importReadyTitle: { en: 'ready to import', fr: 'prêtes à importer', 'pt-BR': 'prontas para importar', it: 'pronte per l\'importazione', es: 'listas para importar' },
  importDuplicatesNote: { en: 'of these look like transactions you already have (same date, amount, and note).', fr: "d'entre elles ressemblent à des transactions que vous avez déjà (même date, montant et note).", 'pt-BR': 'delas parecem transações que você já tem (mesma data, valor e nota).', it: 'di queste sembrano transazioni che hai già (stessa data, importo e nota).', es: 'de estas parecen transacciones que ya tienes (misma fecha, importe y nota).' },
  importSkipDuplicates: { en: 'Import only new', fr: "Importer seulement les nouvelles", 'pt-BR': 'Importar só as novas', it: 'Importa solo le nuove', es: 'Importar solo las nuevas' },
  importAllAnyway: { en: 'Import all anyway', fr: 'Tout importer quand même', 'pt-BR': 'Importar tudo mesmo assim', it: 'Importa tutto comunque', es: 'Importar todo de todos modos' },
  importNoDuplicates: { en: "None of these look like duplicates of what's already here.", fr: "Aucune ne ressemble à un doublon de ce qui est déjà présent.", 'pt-BR': 'Nenhuma parece ser duplicata do que já existe aqui.', it: 'Nessuna sembra un duplicato di ciò che è già presente.', es: 'Ninguna parece un duplicado de lo que ya hay aquí.' },
  versionHistory: { en: 'Version history', fr: 'Historique des versions', 'pt-BR': 'Histórico de versões', it: 'Cronologia versioni', es: 'Historial de versiones' },
  privacyNote: { en: "Your data lives on this device. If you sign in, it's encrypted here before it syncs, so nobody else can read it. Sharing this app's link never shares your numbers.", fr: "Vos données vivent sur cet appareil. Si vous vous connectez, elles sont chiffrées ici avant la synchro, personne d'autre ne peut les lire. Partager le lien de l'application ne partage jamais vos chiffres.", 'pt-BR': 'Seus dados ficam neste aparelho. Se você entrar, eles são criptografados aqui antes de sincronizar, e ninguém mais consegue lê-los. Compartilhar o link do app nunca compartilha seus números.', it: "I tuoi dati stanno su questo dispositivo. Se accedi, vengono cifrati qui prima della sincronizzazione, così nessun altro può leggerli. Condividere il link dell'app non condivide mai i tuoi numeri.", es: 'Tus datos viven en este dispositivo. Si inicias sesión, se cifran aquí antes de sincronizar, así que nadie más puede leerlos. Compartir el enlace de la app nunca comparte tus números.' },
  syncNotSetUp: { en: 'Sync is not set up in this build yet.', fr: "La synchro n'est pas encore configurée dans cette version.", 'pt-BR': 'A sincronização ainda não está configurada nesta versão.', it: 'La sincronizzazione non è ancora configurata in questa versione.', es: 'La sincronización aún no está configurada en esta versión.' },
  back: { en: 'Back', fr: 'Retour', 'pt-BR': 'Voltar', it: 'Indietro', es: 'Atrás' },
  categoriesSettings: { en: 'Categories', fr: 'Catégories', 'pt-BR': 'Categorias', it: 'Categorie', es: 'Categorías' },
  archivedCategories: { en: 'Archived categories', fr: 'Catégories archivées', 'pt-BR': 'Categorias arquivadas', it: 'Categorie archiviate', es: 'Categorías archivadas' },
  archivedCategoriesNote: { en: "Hidden from new transactions, but old ones still show their name and icon correctly.", fr: "Masquées pour les nouvelles transactions, mais les anciennes affichent toujours leur nom et icône correctement.", 'pt-BR': 'Ocultas para novas transações, mas as antigas ainda mostram o nome e ícone corretamente.', it: 'Nascoste per le nuove transazioni, ma quelle vecchie mostrano ancora nome e icona correttamente.', es: 'Ocultas para nuevas transacciones, pero las antiguas siguen mostrando su nombre e icono correctamente.' },
  restore: { en: 'Restore', fr: 'Restaurer', 'pt-BR': 'Restaurar', it: 'Ripristina', es: 'Restaurar' },
  archiveCategoryConfirm: { en: '"{name}" has existing transactions. Archiving it hides it from new transactions but keeps old ones showing correctly, and you can restore it later. Archive anyway?', fr: '« {name} » a des transactions existantes. L\'archiver la masque pour les nouvelles transactions mais les anciennes continuent de s\'afficher correctement, et vous pourrez la restaurer plus tard. Archiver quand même ?', 'pt-BR': '"{name}" tem transações existentes. Arquivá-la a oculta de novas transações mas as antigas continuam mostrando corretamente, e você pode restaurá-la depois. Arquivar mesmo assim?', it: '"{name}" ha transazioni esistenti. Archiviarla la nasconde dalle nuove transazioni ma quelle vecchie continuano a essere mostrate correttamente, e potrai ripristinarla più avanti. Archiviare comunque?', es: '"{name}" tiene transacciones existentes. Archivarla la oculta de nuevas transacciones pero las antiguas siguen mostrándose correctamente, y podrás restaurarla después. ¿Archivar de todos modos?' },
  dataAndBackup: { en: 'Data & backup', fr: 'Données et sauvegarde', 'pt-BR': 'Dados e backup', it: 'Dati e backup', es: 'Datos y copia' },
  about: { en: 'About', fr: 'À propos', 'pt-BR': 'Sobre', it: 'Informazioni', es: 'Acerca de' },
  security: { en: 'Security', fr: 'Sécurité', 'pt-BR': 'Segurança', it: 'Sicurezza', es: 'Seguridad' },
  enterPasscode: { en: 'Enter passcode', fr: 'Entrez le code', 'pt-BR': 'Digite a senha', it: 'Inserisci il codice', es: 'Introduce el código' },
  unlock: { en: 'Unlock', fr: 'Déverrouiller', 'pt-BR': 'Desbloquear', it: 'Sblocca', es: 'Desbloquear' },
  incorrectPasscode: { en: 'Incorrect passcode', fr: 'Code incorrect', 'pt-BR': 'Senha incorreta', it: 'Codice errato', es: 'Código incorrecto' },
  passcodeNote: { en: 'A local passcode asked for each time you open the app. This is a privacy screen, not encryption, your data is still stored the same way on this device.', fr: "Un code local demandé à chaque ouverture de l'application. C'est un écran de confidentialité, pas un chiffrement, vos données restent stockées de la même façon sur cet appareil.", 'pt-BR': 'Uma senha local pedida toda vez que você abre o app. Isso é uma tela de privacidade, não criptografia, seus dados continuam armazenados da mesma forma neste aparelho.', it: 'Un codice locale richiesto ogni volta che apri l\'app. Questa è una schermata di privacy, non crittografia, i tuoi dati restano archiviati allo stesso modo su questo dispositivo.', es: 'Un código local pedido cada vez que abres la app. Esto es una pantalla de privacidad, no cifrado, tus datos siguen almacenados igual en este dispositivo.' },
  currentPasscode: { en: 'Current passcode', fr: 'Code actuel', 'pt-BR': 'Senha atual', it: 'Codice attuale', es: 'Código actual' },
  newPasscode: { en: 'New passcode (4+ digits)', fr: 'Nouveau code (4 chiffres min.)', 'pt-BR': 'Nova senha (4+ dígitos)', it: 'Nuovo codice (min. 4 cifre)', es: 'Nuevo código (4+ dígitos)' },
  confirmPasscode: { en: 'Confirm passcode', fr: 'Confirmez le code', 'pt-BR': 'Confirme a senha', it: 'Conferma il codice', es: 'Confirma el código' },
  setPasscode: { en: 'Set passcode', fr: 'Définir le code', 'pt-BR': 'Definir senha', it: 'Imposta codice', es: 'Establecer código' },
  changePasscode: { en: 'Change passcode', fr: 'Changer le code', 'pt-BR': 'Alterar senha', it: 'Cambia codice', es: 'Cambiar código' },
  removePasscode: { en: 'Remove passcode', fr: 'Supprimer le code', 'pt-BR': 'Remover senha', it: 'Rimuovi codice', es: 'Quitar código' },
  passcodeSet: { en: 'Passcode set', fr: 'Code défini', 'pt-BR': 'Senha definida', it: 'Codice impostato', es: 'Código establecido' },
  passcodeRemoved: { en: 'Passcode removed', fr: 'Code supprimé', 'pt-BR': 'Senha removida', it: 'Codice rimosso', es: 'Código eliminado' },
  passcodeTooShort: { en: 'Use at least 4 digits', fr: 'Utilisez au moins 4 chiffres', 'pt-BR': 'Use pelo menos 4 dígitos', it: 'Usa almeno 4 cifre', es: 'Usa al menos 4 dígitos' },
  passcodesDontMatch: { en: "Passcodes don't match", fr: 'Les codes ne correspondent pas', 'pt-BR': 'As senhas não coincidem', it: 'I codici non corrispondono', es: 'Los códigos no coinciden' },
  a2hsMessage: { en: 'Tap the Share icon below, then "Add to Home Screen" so this opens like a real app next time.', fr: "Appuyez sur l'icône Partager ci-dessous, puis « Sur l'écran d'accueil » pour que ça s'ouvre comme une vraie application la prochaine fois.", 'pt-BR': 'Toque no ícone Compartilhar abaixo e depois em "Adicionar à Tela de Início" para abrir como um app de verdade da próxima vez.', it: 'Tocca l\'icona Condividi qui sotto, poi "Aggiungi alla schermata Home" così si aprirà come un\'app vera la prossima volta.', es: 'Toca el icono Compartir de abajo y luego "Añadir a pantalla de inicio" para que se abra como una app real la próxima vez.' },
  openOnPhone: { en: 'Open on your phone', fr: 'Ouvrez sur votre téléphone', 'pt-BR': 'Abra no seu celular', it: 'Apri sul tuo telefono', es: 'Abre en tu teléfono' },
  openOnPhoneNote: { en: "This app is built for a phone screen. Scan this with your phone's camera to open it there, or continue here anyway.", fr: "Cette application est conçue pour un écran de téléphone. Scannez ce code avec l'appareil photo de votre téléphone pour l'ouvrir là-bas, ou continuez ici quand même.", 'pt-BR': 'Este app foi feito para a tela de um celular. Escaneie com a câmera do seu celular para abrir lá, ou continue aqui mesmo assim.', it: "Questa app è pensata per lo schermo di un telefono. Scansiona con la fotocamera del telefono per aprirla lì, oppure continua qui comunque.", es: 'Esta app está hecha para la pantalla de un teléfono. Escanéalo con la cámara de tu teléfono para abrirlo ahí, o continúa aquí de todos modos.' },
  continueAnyway: { en: 'Continue here anyway', fr: 'Continuer ici quand même', 'pt-BR': 'Continuar aqui mesmo assim', it: 'Continua qui comunque', es: 'Continuar aquí de todos modos' },
  payDay: { en: 'Pay day', fr: 'Jour de paie', 'pt-BR': 'Dia do pagamento', it: 'Giorno di paga', es: 'Día de pago' },
  payDayField: { en: 'Day of month you get paid', fr: 'Jour du mois où vous êtes payé', 'pt-BR': 'Dia do mês em que você recebe', it: 'Giorno del mese in cui vieni pagato', es: 'Día del mes en que te pagan' },
  payDayNote: { en: "Your budget month runs from this day to the day before it next month, instead of the 1st to the end of the calendar month. Set this to 1 to use plain calendar months.", fr: "Votre mois budgétaire va de ce jour jusqu'à la veille de ce jour le mois suivant, au lieu du 1er à la fin du mois calendaire. Réglez sur 1 pour utiliser les mois calendaires normaux.", 'pt-BR': 'Seu mês de orçamento vai deste dia até o dia anterior no mês seguinte, em vez do dia 1 até o fim do mês do calendário. Defina como 1 para usar meses de calendário normais.', it: "Il tuo mese di budget va da questo giorno al giorno prima nel mese successivo, invece che dal 1° alla fine del mese di calendario. Imposta 1 per usare i normali mesi di calendario.", es: 'Tu mes de presupuesto va desde este día hasta el día anterior al mes siguiente, en lugar del día 1 al final del mes calendario. Pon 1 para usar meses de calendario normales.' },
  payDayCurrent: { en: 'Current period', fr: 'Période actuelle', 'pt-BR': 'Período atual', it: 'Periodo attuale', es: 'Período actual' },
  accountsTitle: { en: 'Accounts', fr: 'Comptes', 'pt-BR': 'Contas', it: 'Conti', es: 'Cuentas' },
  accountsNote: { en: 'Each account keeps its own balance and reconciles against its own statement. One figure across two banks can never match either.', fr: 'Chaque compte a son propre solde et se rapproche de son propre relevé. Un seul montant pour deux banques ne peut correspondre à aucune.', 'pt-BR': 'Cada conta tem seu próprio saldo e se reconcilia com o próprio extrato. Um único valor para dois bancos nunca bate com nenhum.', it: 'Ogni conto ha il proprio saldo e si riconcilia con il proprio estratto. Un solo importo per due banche non corrisponde mai a nessuna.', es: 'Cada cuenta tiene su propio saldo y se concilia con su propio extracto. Una sola cifra para dos bancos nunca coincide con ninguno.' },
  trackBalance: { en: 'Track this balance on the dashboard', fr: 'Suivre ce solde sur le tableau de bord', 'pt-BR': 'Acompanhar este saldo no painel', it: 'Mostra questo saldo nella dashboard', es: 'Seguir este saldo en el panel' },
  addAccount: { en: 'Add account', fr: 'Ajouter un compte', 'pt-BR': 'Adicionar conta', it: 'Aggiungi conto', es: 'Añadir cuenta' },
  newAccountName: { en: 'Account name', fr: 'Nom du compte', 'pt-BR': 'Nome da conta', it: 'Nome del conto', es: 'Nombre de la cuenta' },
  legacyCashNotice: { en: 'Your earlier balance of {value} on {date} covered both accounts at once, so it cannot be split between them. Set each account below from its own statement.', fr: "Votre solde précédent de {value} au {date} couvrait les deux comptes à la fois et ne peut pas être réparti. Définissez chaque compte ci-dessous à partir de son relevé.", 'pt-BR': 'Seu saldo anterior de {value} em {date} cobria as duas contas ao mesmo tempo e não pode ser dividido. Defina cada conta abaixo pelo próprio extrato.', it: 'Il saldo precedente di {value} al {date} copriva entrambi i conti insieme e non può essere suddiviso. Imposta ogni conto qui sotto dal suo estratto.', es: 'Tu saldo anterior de {value} el {date} cubría ambas cuentas a la vez y no se puede repartir. Configura cada cuenta abajo con su propio extracto.' },
  accountLabel: { en: 'Account', fr: 'Compte', 'pt-BR': 'Conta', it: 'Conto', es: 'Cuenta' },
  toAccountLabel: { en: 'Moved to', fr: 'Transféré vers', 'pt-BR': 'Movido para', it: 'Spostato su', es: 'Movido a' },
  fromAccountLabel: { en: 'Moved from', fr: 'Transféré depuis', 'pt-BR': 'Movido de', it: 'Spostato da', es: 'Movido desde' },
  toAccountNone: { en: 'Not one of my accounts', fr: "Pas l'un de mes comptes", 'pt-BR': 'Nenhuma das minhas contas', it: 'Non uno dei miei conti', es: 'Ninguna de mis cuentas' },
  deleteAccountConfirm: { en: 'Delete {name}? Its transactions stay, but move to your primary account.', fr: 'Supprimer {name} ? Ses transactions restent, mais passent sur votre compte principal.', 'pt-BR': 'Excluir {name}? As transações ficam, mas passam para a conta principal.', it: 'Eliminare {name}? Le transazioni restano, ma passano al conto principale.', es: '¿Eliminar {name}? Sus transacciones se quedan, pero pasan a tu cuenta principal.' },
  delete: { en: 'Delete', fr: 'Supprimer', 'pt-BR': 'Excluir', it: 'Elimina', es: 'Eliminar' },
  incomeBreakdown: { en: 'Income breakdown', fr: 'Répartition des revenus', 'pt-BR': 'Composição da receita', it: 'Composizione delle entrate', es: 'Desglose de ingresos' },
  excludeFromTotals: { en: 'Exclude from spending totals', fr: 'Exclure des totaux de dépenses', 'pt-BR': 'Excluir dos totais de gastos', it: 'Escludi dai totali di spesa', es: 'Excluir de los totales de gasto' },
  excludeFromTotalsNote: { en: 'Transactions still show in Activity, they just do not count as spending or income.', fr: "Les transactions restent visibles dans l'activité, elles ne comptent simplement pas comme dépenses ou revenus.", 'pt-BR': 'As transações continuam aparecendo na atividade, apenas não contam como gasto ou receita.', it: "Le transazioni restano visibili nell'attività, semplicemente non contano come spesa o entrata.", es: 'Las transacciones siguen apareciendo en la actividad, solo no cuentan como gasto ni ingreso.' },
  excludeAlwaysTransfer: { en: 'Always excluded: this is a transfer category', fr: 'Toujours exclu : catégorie de virement', 'pt-BR': 'Sempre excluído: categoria de transferência', it: 'Sempre escluso: categoria di giroconto', es: 'Siempre excluido: categoría de traspaso' },
  editBill: { en: 'Edit bill', fr: 'Modifier la facture', 'pt-BR': 'Editar conta', it: 'Modifica bolletta', es: 'Editar factura' },
  saveChanges: { en: 'Save changes', fr: 'Enregistrer', 'pt-BR': 'Salvar alterações', it: 'Salva modifiche', es: 'Guardar cambios' },
  linkedBalance: { en: 'Link to a balance account', fr: 'Lier à un compte de solde', 'pt-BR': 'Vincular a uma conta de saldo', it: 'Collega a un conto di saldo', es: 'Vincular a una cuenta de saldo' },
  linkedBalanceNone: { en: 'Not linked', fr: 'Non lié', 'pt-BR': 'Não vinculado', it: 'Non collegato', es: 'Sin vincular' },
  linkedBalanceNote: { en: 'Expenses filed here will bring that debt down on their own, so you do not have to update Balances by hand.', fr: 'Les dépenses classées ici feront baisser cette dette automatiquement, sans avoir à mettre à jour les soldes à la main.', 'pt-BR': 'Despesas lançadas aqui reduzem essa dívida automaticamente, sem precisar atualizar os saldos à mão.', it: 'Le spese registrate qui ridurranno quel debito da sole, senza aggiornare i saldi a mano.', es: 'Los gastos registrados aquí reducirán esa deuda por sí solos, sin actualizar los saldos a mano.' },
  noDebtAccounts: { en: 'No debt accounts to link to yet', fr: 'Aucun compte de dette à lier', 'pt-BR': 'Nenhuma conta de dívida para vincular', it: 'Nessun conto di debito da collegare', es: 'Aún no hay cuentas de deuda que vincular' },
  autoBalanceUpdated: { en: 'Also updated {name} to {value}', fr: '{name} mis à jour à {value}', 'pt-BR': '{name} também atualizado para {value}', it: 'Aggiornato anche {name} a {value}', es: '{name} también actualizado a {value}' },
  autoTag: { en: 'auto', fr: 'auto', 'pt-BR': 'auto', it: 'auto', es: 'auto' },
  transferTag: { en: 'transfer', fr: 'virement', 'pt-BR': 'transferência', it: 'giroconto', es: 'traspaso' },
  cashBalance: { en: 'Cash balance', fr: 'Solde disponible', 'pt-BR': 'Saldo em caixa', it: 'Saldo disponibile', es: 'Saldo disponible' },
  cashNote: { en: 'A running balance: a figure you know was true on a date, plus every transaction logged since. It is only as accurate as your logging, so reconcile it against your real balance now and then.', fr: "Un solde courant : un montant que vous savez exact à une date, plus chaque transaction enregistrée depuis. Il n'est aussi juste que vos saisies, donc rapprochez-le de votre solde réel de temps en temps.", 'pt-BR': 'Um saldo corrente: um valor que você sabe que era verdade numa data, mais cada transação registrada desde então. Ele só é tão exato quanto seus registros, então reconcilie com seu saldo real de vez em quando.', it: 'Un saldo progressivo: un importo che sai era corretto a una data, più ogni transazione registrata da allora. È accurato solo quanto le tue registrazioni, quindi riconcilialo con il saldo reale di tanto in tanto.', es: 'Un saldo corriente: un importe que sabes que era correcto en una fecha, más cada transacción registrada desde entonces. Solo es tan exacto como tus registros, así que concílialo con tu saldo real de vez en cuando.' },
  cashShowOnDashboard: { en: 'Show on the dashboard', fr: 'Afficher sur le tableau de bord', 'pt-BR': 'Mostrar no painel', it: 'Mostra nella dashboard', es: 'Mostrar en el panel' },
  cashOpeningValue: { en: 'Balance you know is correct', fr: 'Solde que vous savez exact', 'pt-BR': 'Saldo que você sabe estar correto', it: 'Saldo che sai essere corretto', es: 'Saldo que sabes correcto' },
  cashOpeningDate: { en: 'Correct as of', fr: 'Exact au', 'pt-BR': 'Correto em', it: 'Corretto al', es: 'Correcto a fecha de' },
  cashSince: { en: 'since', fr: 'depuis le', 'pt-BR': 'desde', it: 'dal', es: 'desde el' },
  cashCounted: { en: 'entries counted', fr: 'entrées comptées', 'pt-BR': 'lançamentos contados', it: 'voci conteggiate', es: 'apuntes contados' },
  cashReconcile: { en: 'Reconcile', fr: 'Rapprocher', 'pt-BR': 'Reconciliar', it: 'Riconcilia', es: 'Conciliar' },
  cashReconcileNote: { en: 'Enter what your account actually says. Any difference is something that was never logged — a withdrawal, a transfer, a forgotten expense. Re-anchoring makes the figure true again from today.', fr: "Entrez ce que dit réellement votre compte. Toute différence correspond à quelque chose qui n'a jamais été saisi — un retrait, un virement, une dépense oubliée. Le recalage rend le montant juste à partir d'aujourd'hui.", 'pt-BR': 'Digite o que sua conta realmente diz. Qualquer diferença é algo que nunca foi registrado — um saque, uma transferência, uma despesa esquecida. Reancorar torna o valor verdadeiro a partir de hoje.', it: "Inserisci quello che dice davvero il tuo conto. Ogni differenza è qualcosa che non è mai stato registrato — un prelievo, un bonifico, una spesa dimenticata. Riancorare rende l'importo di nuovo corretto da oggi.", es: 'Introduce lo que dice realmente tu cuenta. Cualquier diferencia es algo que nunca se registró — una retirada, una transferencia, un gasto olvidado. Reanclar hace que el importe vuelva a ser correcto desde hoy.' },
  cashRealValue: { en: 'What your account actually says', fr: 'Ce que dit votre compte', 'pt-BR': 'O que sua conta realmente diz', it: 'Quanto dice il tuo conto', es: 'Lo que dice tu cuenta' },
  cashMatches: { en: 'Matches — nothing missing', fr: 'Correspond — rien ne manque', 'pt-BR': 'Bate — nada faltando', it: 'Corrisponde — non manca nulla', es: 'Coincide — no falta nada' },
  cashUnaccounted: { en: 'unaccounted for', fr: 'non justifié', 'pt-BR': 'não justificado', it: 'non giustificato', es: 'sin justificar' },
  cashReAnchor: { en: 'Use this figure from today', fr: "Utiliser ce montant à partir d'aujourd'hui", 'pt-BR': 'Usar este valor a partir de hoje', it: 'Usa questo importo da oggi', es: 'Usar este importe desde hoy' },
  payDayModeDay: { en: 'A day of the month', fr: 'Un jour du mois', 'pt-BR': 'Um dia do mês', it: 'Un giorno del mese', es: 'Un día del mes' },
  payDayModeLastWeekday: { en: 'Last weekday of the month', fr: 'Dernier jour de semaine du mois', 'pt-BR': 'Último dia da semana do mês', it: 'Ultimo giorno della settimana del mese', es: 'Último día de la semana del mes' },
  payDayModeLastWorking: { en: 'Last working day of the month', fr: 'Dernier jour ouvré du mois', 'pt-BR': 'Último dia útil do mês', it: 'Ultimo giorno lavorativo del mese', es: 'Último día laborable del mes' },
  weekday: { en: 'Weekday', fr: 'Jour de la semaine', 'pt-BR': 'Dia da semana', it: 'Giorno della settimana', es: 'Día de la semana' },

  // Dashboard burn-down hero + progressive disclosure (v2.1)
  // Account and sync (Dec 2026): sign in, encrypted upload, sync status
  cloudTagline: { en: "Your money, on every device", fr: "Votre argent, sur tous vos appareils", 'pt-BR': "Seu dinheiro, em todos os aparelhos", it: "I tuoi soldi, su ogni dispositivo", es: "Tu dinero, en todos tus dispositivos" },
  email: { en: "Email", fr: "E-mail", 'pt-BR': "E-mail", it: "Email", es: "Correo" },
  password: { en: "Password", fr: "Mot de passe", 'pt-BR': "Senha", it: "Password", es: "Contraseña" },
  signIn: { en: "Sign in", fr: "Se connecter", 'pt-BR': "Entrar", it: "Accedi", es: "Iniciar sesión" },
  createAccount: { en: "Create an account", fr: "Créer un compte", 'pt-BR': "Criar uma conta", it: "Crea un account", es: "Crear una cuenta" },
  haveAccount: { en: "I have an account", fr: "J'ai un compte", 'pt-BR': "Já tenho conta", it: "Ho già un account", es: "Ya tengo cuenta" },
  forgotPassword: { en: "Forgot password", fr: "Mot de passe oublié", 'pt-BR': "Esqueci a senha", it: "Password dimenticata", es: "He olvidado la contraseña" },
  cloudPrivacyNote: { en: "Your data is encrypted on this device before it leaves. The server only ever holds scrambled data, so nobody but you can read it, not even Gild.", fr: "Vos données sont chiffrées sur cet appareil avant de partir. Le serveur ne garde que des données brouillées : personne d'autre que vous ne peut les lire, pas même Gild.", 'pt-BR': "Seus dados são criptografados neste aparelho antes de sair. O servidor só guarda dados embaralhados, então ninguém além de você consegue lê-los, nem o Gild.", it: "I tuoi dati vengono cifrati su questo dispositivo prima di uscire. Il server conserva solo dati illeggibili: nessuno tranne te può leggerli, nemmeno Gild.", es: "Tus datos se cifran en este dispositivo antes de salir. El servidor solo guarda datos ilegibles, así que nadie más que tú puede leerlos, ni siquiera Gild." },
  passwordHint: { en: "At least 8 characters. It also unlocks your data, so keep it somewhere safe.", fr: "Au moins 8 caractères. Il déverrouille aussi vos données : gardez-le en lieu sûr.", 'pt-BR': "Pelo menos 8 caracteres. Ela também desbloqueia seus dados, então guarde-a bem.", it: "Almeno 8 caratteri. Sblocca anche i tuoi dati, quindi conservala bene.", es: "Al menos 8 caracteres. También desbloquea tus datos, así que guárdala bien." },
  confirmEmailSent: { en: "Check your email and tap the link to confirm, then sign in here.", fr: "Consultez vos e-mails et touchez le lien pour confirmer, puis connectez-vous ici.", 'pt-BR': "Veja seu e-mail e toque no link para confirmar, depois entre aqui.", it: "Controlla l'email e tocca il link per confermare, poi accedi qui.", es: "Mira tu correo y toca el enlace para confirmar; luego inicia sesión aquí." },
  sendResetLink: { en: "Send reset link", fr: "Envoyer le lien", 'pt-BR': "Enviar link", it: "Invia link", es: "Enviar enlace" },
  resetSent: { en: "If that email has an account, a reset link is on its way.", fr: "Si cet e-mail a un compte, un lien de réinitialisation arrive.", 'pt-BR': "Se esse e-mail tiver conta, um link para redefinir está a caminho.", it: "Se quell'email ha un account, il link per reimpostare è in arrivo.", es: "Si ese correo tiene cuenta, va de camino un enlace para restablecerla." },
  backToSignIn: { en: "Back to sign in", fr: "Retour à la connexion", 'pt-BR': "Voltar para entrar", it: "Torna all'accesso", es: "Volver a iniciar sesión" },
  newPasswordTitle: { en: "Choose a new password", fr: "Choisissez un nouveau mot de passe", 'pt-BR': "Escolha uma nova senha", it: "Scegli una nuova password", es: "Elige una contraseña nueva" },
  newPassword: { en: "New password", fr: "Nouveau mot de passe", 'pt-BR': "Nova senha", it: "Nuova password", es: "Contraseña nueva" },
  saveNewPassword: { en: "Save new password", fr: "Enregistrer", 'pt-BR': "Salvar nova senha", it: "Salva nuova password", es: "Guardar contraseña" },
  newPasswordDone: { en: "Password changed. Your data is still locked with the old one: sign in on your phone with the new password and it will lock it again.", fr: "Mot de passe changé. Vos données restent verrouillées avec l'ancien : connectez-vous sur votre téléphone avec le nouveau pour les verrouiller à nouveau.", 'pt-BR': "Senha alterada. Seus dados continuam trancados com a antiga: entre no celular com a nova senha e ele vai trancá-los de novo.", it: "Password cambiata. I dati restano bloccati con la vecchia: accedi dal telefono con la nuova e li bloccherà di nuovo.", es: "Contraseña cambiada. Tus datos siguen bloqueados con la antigua: inicia sesión en el móvil con la nueva y los volverá a bloquear." },
  uploadTitlePhone: { en: "Upload this phone's data?", fr: "Envoyer les données de ce téléphone ?", 'pt-BR': "Enviar os dados deste celular?", it: "Caricare i dati di questo telefono?", es: "¿Subir los datos de este móvil?" },
  uploadTitleWeb: { en: "Upload this browser's data?", fr: "Envoyer les données de ce navigateur ?", 'pt-BR': "Enviar os dados deste navegador?", it: "Caricare i dati di questo browser?", es: "¿Subir los datos de este navegador?" },
  uploadSub: { en: "It's encrypted with your password first, then saved to your account so the website and any other device can see it.", fr: "Elles sont d'abord chiffrées avec votre mot de passe, puis enregistrées sur votre compte pour que le site et vos autres appareils les voient.", 'pt-BR': "Eles são criptografados com sua senha primeiro e depois salvos na sua conta, para o site e outros aparelhos verem.", it: "Prima vengono cifrati con la tua password, poi salvati nel tuo account così il sito e gli altri dispositivi li vedono.", es: "Primero se cifran con tu contraseña y luego se guardan en tu cuenta para que la web y otros dispositivos los vean." },
  uploadNote: { en: "Nothing leaves this device unencrypted, and it keeps its own full copy.", fr: "Rien ne quitte cet appareil sans être chiffré, et il garde sa propre copie complète.", 'pt-BR': "Nada sai deste aparelho sem criptografia, e ele mantém sua própria cópia completa.", it: "Niente lascia questo dispositivo senza cifratura, e lui tiene la sua copia completa.", es: "Nada sale de este dispositivo sin cifrar, y conserva su propia copia completa." },
  uploadButton: { en: "Upload and turn on sync", fr: "Envoyer et synchroniser", 'pt-BR': "Enviar e ativar a sincronização", it: "Carica e attiva la sincronizzazione", es: "Subir y activar la sincronización" },
  countTransactions: { en: "transactions", fr: "transactions", 'pt-BR': "transações", it: "transazioni", es: "movimientos" },
  countBills: { en: "bills", fr: "factures", 'pt-BR': "contas", it: "bollette", es: "facturas" },
  countBalances: { en: "balances", fr: "soldes", 'pt-BR': "saldos", it: "saldi", es: "saldos" },
  chooseTitle: { en: "Your account already has data", fr: "Votre compte a déjà des données", 'pt-BR': "Sua conta já tem dados", it: "Il tuo account ha già dei dati", es: "Tu cuenta ya tiene datos" },
  chooseSub: { en: "This device has {local} transactions and your account has {remote}. Which do you want to keep? The other is replaced.", fr: "Cet appareil a {local} transactions et votre compte {remote}. Lesquelles garder ? Les autres sont remplacées.", 'pt-BR': "Este aparelho tem {local} transações e sua conta tem {remote}. Quais você quer manter? As outras são substituídas.", it: "Questo dispositivo ha {local} transazioni e il tuo account {remote}. Quali vuoi tenere? Le altre vengono sostituite.", es: "Este dispositivo tiene {local} movimientos y tu cuenta {remote}. ¿Cuáles quieres conservar? Los otros se sustituyen." },
  keepAccount: { en: "Use the account's data", fr: "Garder celles du compte", 'pt-BR': "Usar os da conta", it: "Usa quelli dell'account", es: "Usar los de la cuenta" },
  keepDevice: { en: "Use this device's data", fr: "Garder celles de cet appareil", 'pt-BR': "Usar os deste aparelho", it: "Usa quelli di questo dispositivo", es: "Usar los de este dispositivo" },
  relockTitle: { en: "Your data is locked with your old password", fr: "Vos données sont verrouillées avec votre ancien mot de passe", 'pt-BR': "Seus dados estão trancados com a senha antiga", it: "I tuoi dati sono bloccati con la vecchia password", es: "Tus datos están bloqueados con la contraseña antigua" },
  relockSub: { en: "Your password was reset, so the copy in your account can't be opened with the new one. This device has its own copy: lock it with the new password and upload it again.", fr: "Votre mot de passe a été réinitialisé, la copie du compte ne s'ouvre donc pas avec le nouveau. Cet appareil a sa propre copie : verrouillez-la avec le nouveau mot de passe et envoyez-la à nouveau.", 'pt-BR': "Sua senha foi redefinida, então a cópia da conta não abre com a nova. Este aparelho tem a própria cópia: tranque-a com a nova senha e envie de novo.", it: "La password è stata reimpostata, quindi la copia nell'account non si apre con la nuova. Questo dispositivo ha la sua copia: bloccala con la nuova password e caricala di nuovo.", es: "Tu contraseña se restableció, así que la copia de la cuenta no se abre con la nueva. Este dispositivo tiene su propia copia: bloquéala con la nueva contraseña y súbela otra vez." },
  relockButton: { en: "Lock this device's copy and upload", fr: "Verrouiller cette copie et envoyer", 'pt-BR': "Trancar esta cópia e enviar", it: "Blocca questa copia e carica", es: "Bloquear esta copia y subirla" },
  relockNoData: { en: "Sign in on a device that has your data, such as your phone, to lock it with the new password.", fr: "Connectez-vous sur un appareil qui a vos données, comme votre téléphone, pour les verrouiller avec le nouveau mot de passe.", 'pt-BR': "Entre num aparelho que tenha seus dados, como o celular, para trancá-los com a nova senha.", it: "Accedi da un dispositivo che ha i tuoi dati, come il telefono, per bloccarli con la nuova password.", es: "Inicia sesión en un dispositivo con tus datos, como el móvil, para bloquearlos con la nueva contraseña." },
  accountAndSync: { en: "Account and sync", fr: "Compte et synchronisation", 'pt-BR': "Conta e sincronização", it: "Account e sincronizzazione", es: "Cuenta y sincronización" },
  accountAndSyncSub: { en: "Sign in to see your data on the website and any other device", fr: "Connectez-vous pour voir vos données sur le site et vos autres appareils", 'pt-BR': "Entre para ver seus dados no site e em outros aparelhos", it: "Accedi per vedere i dati sul sito e sugli altri dispositivi", es: "Inicia sesión para ver tus datos en la web y otros dispositivos" },
  signedInAs: { en: "Signed in as", fr: "Connecté en tant que", 'pt-BR': "Conectado como", it: "Accesso come", es: "Sesión de" },
  lastSynced: { en: "Last synced", fr: "Dernière synchro", 'pt-BR': "Última sincronização", it: "Ultima sincronizzazione", es: "Última sincronización" },
  encryption: { en: "Encryption", fr: "Chiffrement", 'pt-BR': "Criptografia", it: "Cifratura", es: "Cifrado" },
  encryptionOnDevice: { en: "On this device", fr: "Sur cet appareil", 'pt-BR': "Neste aparelho", it: "Su questo dispositivo", es: "En este dispositivo" },
  thisDeviceCopy: { en: "This device's copy", fr: "Copie de cet appareil", 'pt-BR': "Cópia deste aparelho", it: "Copia di questo dispositivo", es: "Copia de este dispositivo" },
  syncNow: { en: "Sync now", fr: "Synchroniser", 'pt-BR': "Sincronizar agora", it: "Sincronizza ora", es: "Sincronizar ahora" },
  changePassword: { en: "Change password", fr: "Changer le mot de passe", 'pt-BR': "Mudar a senha", it: "Cambia password", es: "Cambiar contraseña" },
  passwordChanged: { en: "Password changed", fr: "Mot de passe changé", 'pt-BR': "Senha alterada", it: "Password cambiata", es: "Contraseña cambiada" },
  signOut: { en: "Sign out", fr: "Se déconnecter", 'pt-BR': "Sair", it: "Esci", es: "Cerrar sesión" },
  signOutNote: { en: "Signing out of the phone keeps its copy and stops syncing. Signing out of the website clears it from that browser.", fr: "Se déconnecter du téléphone garde sa copie et arrête la synchro. Se déconnecter du site l'efface de ce navigateur.", 'pt-BR': "Sair no celular mantém a cópia e para a sincronização. Sair no site apaga os dados daquele navegador.", it: "Uscire dal telefono tiene la copia e ferma la sincronizzazione. Uscire dal sito la cancella da quel browser.", es: "Cerrar sesión en el móvil conserva su copia y para la sincronización. En la web, la borra de ese navegador." },
  forgotNote: { en: "Forgot your password? Reset it by email, then sign in on the phone: it locks its copy with the new password and uploads it again.", fr: "Mot de passe oublié ? Réinitialisez-le par e-mail, puis connectez-vous sur le téléphone : il verrouille sa copie avec le nouveau et l'envoie à nouveau.", 'pt-BR': "Esqueceu a senha? Redefina por e-mail e entre no celular: ele tranca a cópia com a nova senha e envia de novo.", it: "Password dimenticata? Reimpostala via email, poi accedi dal telefono: blocca la sua copia con la nuova e la ricarica.", es: "¿Olvidaste la contraseña? Restablécela por correo y luego inicia sesión en el móvil: bloquea su copia con la nueva y la vuelve a subir." },
  syncSyncing: { en: "Syncing", fr: "Synchro…", 'pt-BR': "Sincronizando", it: "Sincronizzo", es: "Sincronizando" },
  syncSynced: { en: "Synced", fr: "Synchronisé", 'pt-BR': "Sincronizado", it: "Sincronizzato", es: "Sincronizado" },
  syncOffline: { en: "Offline", fr: "Hors ligne", 'pt-BR': "Offline", it: "Offline", es: "Sin conexión" },
  errCantReach: { en: "Can't reach Gild's server. Check your connection and try again.", fr: "Impossible de joindre le serveur de Gild. Vérifiez votre connexion et réessayez.", 'pt-BR': "Não foi possível acessar o servidor do Gild. Verifique sua conexão e tente de novo.", it: "Impossibile raggiungere il server di Gild. Controlla la connessione e riprova.", es: "No se puede conectar con el servidor de Gild. Revisa tu conexión e inténtalo de nuevo." },
  errWrongLogin: { en: "That email and password don't match.", fr: "Cet e-mail et ce mot de passe ne correspondent pas.", 'pt-BR': "Esse e-mail e essa senha não conferem.", it: "Email e password non corrispondono.", es: "Ese correo y esa contraseña no coinciden." },
  errNotConfirmed: { en: "Confirm your email first: open the link we sent you.", fr: "Confirmez d'abord votre e-mail : ouvrez le lien que nous vous avons envoyé.", 'pt-BR': "Confirme seu e-mail primeiro: abra o link que enviamos.", it: "Prima conferma la tua email: apri il link che ti abbiamo inviato.", es: "Primero confirma tu correo: abre el enlace que te enviamos." },
  errAlreadyRegistered: { en: "There's already an account with this email. Sign in instead.", fr: "Un compte existe déjà avec cet e-mail. Connectez-vous plutôt.", 'pt-BR': "Já existe uma conta com este e-mail. Entre em vez disso.", it: "Esiste già un account con questa email. Accedi.", es: "Ya hay una cuenta con este correo. Inicia sesión." },
  errTooMany: { en: "Too many tries. Wait a minute and try again.", fr: "Trop de tentatives. Attendez une minute et réessayez.", 'pt-BR': "Tentativas demais. Espere um minuto e tente de novo.", it: "Troppi tentativi. Aspetta un minuto e riprova.", es: "Demasiados intentos. Espera un minuto e inténtalo de nuevo." },
  syncError: { en: "Sync failed", fr: "Échec de la synchro", 'pt-BR': "Falha ao sincronizar", it: "Sincronizzazione non riuscita", es: "Error al sincronizar" },
  syncLocked: { en: "Sign in again", fr: "Reconnectez-vous", 'pt-BR': "Entre de novo", it: "Accedi di nuovo", es: "Vuelve a iniciar sesión" },
  notYet: { en: "Not yet", fr: "Pas encore", 'pt-BR': "Ainda não", it: "Non ancora", es: "Aún no" },
  justNow: { en: "just now", fr: "à l'instant", 'pt-BR': "agora mesmo", it: "proprio ora", es: "ahora mismo" },
  minutesAgo: { en: "{n} minutes ago", fr: "il y a {n} minutes", 'pt-BR': "há {n} minutos", it: "{n} minuti fa", es: "hace {n} minutos" },
  txCount: { en: "{n} transactions", fr: "{n} transactions", 'pt-BR': "{n} transações", it: "{n} transazioni", es: "{n} movimientos" },
  working: { en: "Working…", fr: "Un instant…", 'pt-BR': "Um momento…", it: "Un momento…", es: "Un momento…" },
  // Free until payday (Dec 2026): the dial reads real balances, the old figure moves underneath
  freeUntilPayday: { en: 'Free until payday', fr: "Libre jusqu'à la paie", 'pt-BR': 'Livre até o pagamento', it: 'Libero fino allo stipendio', es: 'Libre hasta el cobro' },
  aboutADay: { en: 'About {amount} a day', fr: 'Environ {amount} par jour', 'pt-BR': 'Cerca de {amount} por dia', it: 'Circa {amount} al giorno', es: 'Unos {amount} al día' },
  inAccounts: { en: 'In accounts', fr: 'Sur les comptes', 'pt-BR': 'Nas contas', it: 'Sui conti', es: 'En las cuentas' },
  thisPayVsPeriod: { en: 'This pay vs this period', fr: 'Cette paie face à la période', 'pt-BR': 'Este salário vs o período', it: 'Questo stipendio vs il periodo', es: 'Este sueldo frente al periodo' },
  payLineSub: { en: '{in} in · {spent} spent · {due} bills and transfers', fr: '{in} reçus · {spent} dépensés · {due} factures et virements', 'pt-BR': '{in} entrou · {spent} gasto · {due} contas e transferências', it: '{in} entrati · {spent} spesi · {due} bollette e trasferimenti', es: '{in} de ingresos · {spent} gastado · {due} facturas y transferencias' },
  savedThisPay: { en: '{amount} put into savings', fr: '{amount} mis en épargne', 'pt-BR': '{amount} guardado na poupança', it: '{amount} messi nei risparmi', es: '{amount} a tus ahorros' },
  balanceNowTitle: { en: "What's in {name} now?", fr: 'Combien sur {name} maintenant ?', 'pt-BR': 'Quanto tem em {name} agora?', it: "Quanto c'è su {name} adesso?", es: '¿Cuánto hay en {name} ahora?' },
  balanceNowSub: { en: "Last balance was from {date}. Gild has added and taken away what you've logged since.", fr: 'Dernier solde du {date}. Gild a ajouté et retiré ce que vous avez saisi depuis.', 'pt-BR': 'O último saldo é de {date}. O Gild somou e subtraiu o que você registrou desde então.', it: "L'ultimo saldo è del {date}. Gild ha aggiunto e tolto quello che hai registrato da allora.", es: 'El último saldo es del {date}. Gild ha sumado y restado lo que has anotado desde entonces.' },
  balanceFirstSub: { en: 'Type what your bank app shows, so Gild can work out what is free until payday.', fr: "Indiquez ce qu'affiche votre appli bancaire, pour que Gild calcule ce qui reste libre jusqu'à la paie.", 'pt-BR': 'Digite o que o app do banco mostra, para o Gild calcular o que está livre até o pagamento.', it: "Scrivi quello che mostra l'app della banca, così Gild calcola cosa resta libero fino allo stipendio.", es: 'Escribe lo que muestra la app del banco, para que Gild calcule lo que queda libre hasta el cobro.' },
  balanceAgeSub: { en: '{name} is {n} days old', fr: '{name} date de {n} jours', 'pt-BR': '{name} tem {n} dias', it: '{name} è di {n} giorni fa', es: '{name} es de hace {n} días' },
  daysOld: { en: '{n} days old', fr: 'il y a {n} jours', 'pt-BR': 'há {n} dias', it: '{n} giorni fa', es: 'hace {n} días' },
  noBalanceYet: { en: 'no balance yet', fr: 'pas encore de solde', 'pt-BR': 'sem saldo ainda', it: 'ancora nessun saldo', es: 'sin saldo aún' },
  fromYourEntries: { en: 'from your entries', fr: 'selon vos saisies', 'pt-BR': 'pelos seus registros', it: 'dalle tue voci', es: 'según tus apuntes' },
  accountRole: { en: 'Counts as', fr: 'Compte comme', 'pt-BR': 'Conta como', it: 'Conta come', es: 'Cuenta como' },
  roleSpending: { en: 'Spending money', fr: 'Argent à dépenser', 'pt-BR': 'Dinheiro para gastar', it: 'Soldi da spendere', es: 'Dinero para gastar' },
  roleSavings: { en: 'Savings pot', fr: "Cagnotte d'épargne", 'pt-BR': 'Cofrinho', it: 'Salvadanaio', es: 'Hucha de ahorro' },
  roleCard: { en: 'Credit card', fr: 'Carte de crédit', 'pt-BR': 'Cartão de crédito', it: 'Carta di credito', es: 'Tarjeta de crédito' },
  roleNote: { en: 'Only spending money counts towards "Free until payday".', fr: "Seul l'argent à dépenser compte dans « Libre jusqu'à la paie ».", 'pt-BR': 'Só o dinheiro para gastar entra em "Livre até o pagamento".', it: 'Solo i soldi da spendere contano in "Libero fino allo stipendio".', es: 'Solo el dinero para gastar cuenta en "Libre hasta el cobro".' },
  safeToSpend: { en: 'Safe to spend', fr: 'Dépensable', 'pt-BR': 'Pode gastar', it: 'Spendibile', es: 'Puedes gastar' },
  safeToSpendToday: { en: 'Safe to spend today', fr: "Dépensable aujourd'hui", 'pt-BR': 'Pode gastar hoje', it: 'Spendibile oggi', es: 'Puedes gastar hoy' },
  overBy: { en: 'Short by', fr: 'Il manque', 'pt-BR': 'Faltam', it: 'Mancano', es: 'Faltan' },
  stillToCome: { en: 'of bills and savings still to come', fr: "de factures et d'épargne encore à venir", 'pt-BR': 'em contas e poupança ainda por vir', it: 'di bollette e risparmi ancora da pagare', es: 'en facturas y ahorro aún por venir' },
  untilDate: { en: 'until', fr: "jusqu'au", 'pt-BR': 'até', it: 'fino al', es: 'hasta el' },
  billsDue: { en: 'Bills due', fr: 'Factures à payer', 'pt-BR': 'Contas a pagar', it: 'Bollette da pagare', es: 'Facturas pendientes' },
  setAside: { en: 'Set aside', fr: 'Mis de côté', 'pt-BR': 'Guardado', it: 'Messo da parte', es: 'Apartado' },
  goal: { en: 'Goal', fr: 'Objectif', 'pt-BR': 'Meta', it: 'Obiettivo', es: 'Meta' },
  onTrack: { en: 'On track', fr: 'En bonne voie', 'pt-BR': 'No ritmo', it: 'In linea', es: 'En camino' },
  behind: { en: 'Behind', fr: 'En retard', 'pt-BR': 'Atrasado', it: 'In ritardo', es: 'Atrasado' },
  goalReached: { en: 'Reached', fr: 'Atteint', 'pt-BR': 'Alcançada', it: 'Raggiunto', es: 'Alcanzada' },
  ofAmount: { en: 'of', fr: 'sur', 'pt-BR': 'de', it: 'su', es: 'de' },
  eachPayday: { en: 'each payday', fr: 'à chaque paie', 'pt-BR': 'a cada pagamento', it: 'a ogni stipendio', es: 'cada día de cobro' },
  toGo: { en: 'to go', fr: 'restantes', 'pt-BR': 'faltando', it: 'mancanti', es: 'pendientes' },
  byDate: { en: 'by', fr: "d'ici le", 'pt-BR': 'até', it: 'entro il', es: 'para el' },
  needs: { en: 'Needs', fr: 'Il faut', 'pt-BR': 'Precisa de', it: 'Servono', es: 'Necesita' },
  setGoal: { en: 'Set a goal', fr: 'Fixer un objectif', 'pt-BR': 'Definir meta', it: 'Imposta obiettivo', es: 'Fijar meta' },
  editGoal: { en: 'Edit goal', fr: "Modifier l'objectif", 'pt-BR': 'Editar meta', it: 'Modifica obiettivo', es: 'Editar meta' },
  goalTarget: { en: 'Target amount', fr: 'Montant visé', 'pt-BR': 'Valor da meta', it: 'Importo obiettivo', es: 'Importe objetivo' },
  goalDate: { en: 'Needed by', fr: 'Pour le', 'pt-BR': 'Até quando', it: 'Entro il', es: 'Para cuándo' },
  removeGoal: { en: 'Remove goal', fr: "Supprimer l'objectif", 'pt-BR': 'Remover meta', it: 'Rimuovi obiettivo', es: 'Quitar meta' },
  leftToSpend: { en: 'Left to spend', fr: 'Reste à dépenser', 'pt-BR': 'Disponível para gastar', it: 'Ancora da spendere', es: 'Disponible para gastar' },
  overspent: { en: 'Overspent this period', fr: 'Dépassement ce mois', 'pt-BR': 'Gasto excedido no período', it: 'Speso in eccesso', es: 'Gasto excedido en el período' },
  daysLeft: { en: 'days left', fr: 'jours restants', 'pt-BR': 'dias restantes', it: 'giorni rimasti', es: 'días restantes' },
  dayLeft: { en: 'day left', fr: 'jour restant', 'pt-BR': 'dia restante', it: 'giorno rimasto', es: 'día restante' },
  perDay: { en: 'day', fr: 'jour', 'pt-BR': 'dia', it: 'giorno', es: 'día' },
  periodEnded: { en: 'Period ended', fr: 'Période terminée', 'pt-BR': 'Período encerrado', it: 'Periodo terminato', es: 'Período terminado' },
  upcoming: { en: 'Upcoming', fr: 'À venir', 'pt-BR': 'Em breve', it: 'In arrivo', es: 'Próximamente' },
  spentOfIncome: { en: 'spent of', fr: 'dépensé sur', 'pt-BR': 'gasto de', it: 'speso su', es: 'gastado de' },
  insights: { en: 'Insights', fr: 'Analyses', 'pt-BR': 'Análises', it: 'Analisi', es: 'Análisis' },
  showUnused: { en: 'Show unused', fr: 'Afficher inutilisées', 'pt-BR': 'Mostrar não usadas', it: 'Mostra inutilizzate', es: 'Mostrar sin usar' },
  hideUnused: { en: 'Hide unused', fr: 'Masquer inutilisées', 'pt-BR': 'Ocultar não usadas', it: 'Nascondi inutilizzate', es: 'Ocultar sin usar' },
  lastMonthWas: { en: 'last month', fr: 'le mois dernier', 'pt-BR': 'mês passado', it: 'mese scorso', es: 'el mes pasado' },
  more: { en: 'More', fr: 'Plus', 'pt-BR': 'Mais', it: 'Altro', es: 'Más' },
  navigation: { en: 'Navigation', fr: 'Navigation', 'pt-BR': 'Navegação', it: 'Navigazione', es: 'Navegación' }
}

export function t(lang, key) {
  const entry = strings[key]
  if (!entry) return key
  return entry[lang] || entry.en || key
}

// t() plus {placeholder} substitution.
export function tf(lang, key, vars = {}) {
  return t(lang, key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
}

// --- Locale-aware formatting -------------------------------------------
// The app supports five languages and EUR/USD/GBP. Numbers, currency
// symbol placement, and month names must follow the reader's locale, not
// a hardcoded en-US one, so amounts read naturally for a family member in
// any of the five languages.
const LOCALE_BY_LANG = {
  en: 'en-IE', // euro-first English formatting (€1,045) — the app's default currency
  fr: 'fr-FR',
  'pt-BR': 'pt-BR',
  it: 'it-IT',
  es: 'es-ES'
}

export function localeFor(lang) {
  return LOCALE_BY_LANG[lang] || 'en-US'
}

// Reads an amount the person typed, in whichever way they wrote it: "12.50",
// "12,50", "1,250.00", "1.250,00", "€ 12". Money fields are plain text fields
// (a number field quietly drops a comma, so "12,50" arrived as 1250), which
// makes this the one place that decides what a separator means.
// - Both separators present: the last one is the decimal point.
// - One separator once: a decimal point, unless it is followed by exactly
//   three digits and isn't this language's decimal mark ("1,250" in English
//   is twelve hundred and fifty; "1,250" in French is 1.25).
// - One separator several times: thousands grouping.
// Rounds to cents, so 0.004 reads as 0 and fails a "more than zero" check.
// Returns NaN when it isn't a number.
const DECIMAL_MARK = { en: '.', fr: ',', 'pt-BR': ',', it: ',', es: ',' }
export function parseAmount(input, lang = 'en') {
  if (typeof input === 'number') return Number.isFinite(input) ? Math.round(input * 100) / 100 : NaN
  let s = String(input ?? '').trim().replace(/[\s\u00a0\u202f'’€$£]/g, '')
  let sign = 1
  if (/^[-−]/.test(s)) {
    sign = -1
    s = s.slice(1)
  }
  if (!s || !/^[\d.,]+$/.test(s) || !/\d/.test(s)) return NaN
  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  let mark = null
  if (lastDot >= 0 && lastComma >= 0) {
    mark = lastDot > lastComma ? '.' : ','
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? '.' : ','
    const times = s.split(sep).length - 1
    const after = s.length - s.lastIndexOf(sep) - 1
    if (times === 1 && !(after === 3 && sep !== (DECIMAL_MARK[lang] || '.'))) mark = sep
  }
  let whole = s
  let frac = ''
  if (mark) {
    whole = s.slice(0, s.lastIndexOf(mark))
    frac = s.slice(s.lastIndexOf(mark) + 1)
  }
  whole = whole.replace(/[.,]/g, '')
  if (/[.,]/.test(frac)) return NaN
  const n = Number(`${whole || '0'}.${frac || '0'}`)
  if (!Number.isFinite(n)) return NaN
  return (sign * Math.round(n * 100)) / 100
}

// Format a decimal amount as localized currency. Defaults to whole units
// (no cents) to stay glanceable, matching the app's existing display, but
// now with correct thousands separators and per-locale symbol placement.
// Building a number formatter costs about 60 times more than using one,
// and a long list formats thousands of amounts, so each one is kept.
const moneyFormats = new Map()
export function formatMoney(lang, currency, amount, { decimals = 0 } = {}) {
  const value = typeof amount === 'number' ? amount : 0
  const code = currency?.code || 'EUR'
  try {
    const key = `${lang}|${code}|${decimals}`
    let f = moneyFormats.get(key)
    if (!f) {
      f = new Intl.NumberFormat(localeFor(lang), {
        style: 'currency',
        currency: code,
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
        currencyDisplay: 'narrowSymbol'
      })
      moneyFormats.set(key, f)
    }
    return f.format(value)
  } catch {
    const sym = currency?.symbol || ''
    return `${sym}${value.toFixed(decimals)}`
  }
}

// Short month name in the reader's language (replaces a hardcoded en-US
// call). `monthKey` is a 'YYYY-MM' string.
export function formatMonthShort(lang, monthKey) {
  try {
    return new Date(monthKey + '-02T00:00:00').toLocaleDateString(localeFor(lang), { month: 'short' })
  } catch {
    return monthKey
  }
}
