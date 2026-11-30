export const LANGUAGES = {
  ta: {
    code: 'ta',
    nativeName: 'தமிழ்',
    englishName: 'Tamil',
    speechLocale: 'ta-IN',
    region: 'Tamil Nadu',
  },
  hi: {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    speechLocale: 'hi-IN',
    region: 'Bihar',
  },
};

export const translations = {
  ta: {
    appName: 'ASHA Udhavi',
    appSubtitle: 'குரல் வழி சுகாதார பணி தளம்',
    selectLanguageTitle: 'மொழியைத் தேர்ந்தெடுக்கவும்',
    selectLanguageSubtitle: 'ASHA Udhavi பயன்படுத்த உங்கள் மொழியைத் தொடவும்',
    switchLanguage: 'हिन्दी',
    switchLanguageLabel: 'மொழி மாற்றம்: हिन्दी',

    // Auth & Roles
    signInTitle: 'பணியாளர் உள்நுழைவு',
    signInSubtitle: 'உங்கள் பணியாளர் கணக்கு அல்லது மாதிரி சுயவிவரத்தைத் தேர்ந்தெடுக்கவும்',
    usernameLabel: 'பயனர் பெயர்',
    passwordLabel: 'கடவுச்சொல்',
    signInBtn: 'உள்நுழைக',
    demoQuickLoginTitle: 'உடனடி மாதிரி சுயவிவரங்கள் (உள்ளூர் முறை)',
    demoModeNotice: 'பின்புல சேவையகம் இல்லாதபோது உள்ளூர் ஆஃப்லைன் முறையில் இயங்கும்.',
    backendConnected: 'சேவையகம் இணைக்கப்பட்டது',
    localModeBadge: 'உள்ளூர் ஆஃப்லைன் முறை',
    signOut: 'வெளியேறு',
    roles: {
      worker: 'ASHA பணியாளர்',
      supervisor: 'மேற்பார்வையாளர் (Supervisor)',
      admin: 'நிர்வாகி (Admin)',
    },

    // Worker Navigation (9 Modules)
    navHome: 'முகப்பு',
    navRecord: 'பதிவு செய்',
    navHouseholds: 'குடும்பங்கள்',
    navReports: 'அறிக்கைகள்',
    modules: {
      overview: 'பணி சுருக்கம்',
      voice: 'குரல் உதவியாளர்',
      households: 'குடும்பப் பதிவேடு',
      profile: 'நோயாளி விவரம்',
      visits: 'பார்வை பதிவுகள்',
      followups: 'பின்தொடர்தல்',
      referrals: 'அதிக ஆபத்து பரிந்துரை',
      reports: 'மாதாந்திர அறிக்கை',
      sync: 'ஒத்திசைவு மையம்',
      sup_dashboard: 'செயல்பாட்டு முகப்பு',
      sup_workers: 'ASHA பணியாளர்கள்',
      sup_households: 'குடும்ப மேலாண்மை',
      sup_referrals: 'பரிந்துரை கண்காணிப்பு',
      sup_followups: 'பின்தொடர்தல் கண்காணிப்பு',
      sup_analytics: 'பகுப்பாய்வு & ஏற்றுமதி',
      sup_quality: 'தரவுத் தரம்',
      sup_audit: 'தணிக்கை வரலாறு',
      adm_users: 'பயனர் மேலாண்மை',
      adm_roles: 'பங்கு & அனுமதிகள்',
      adm_languages: 'மொழி அமைப்பு',
      adm_risk_rules: 'ஆபத்து விதிகள்',
      adm_programme: 'திட்ட அமைப்பு',
      adm_health: 'கணினி நிலை',
      adm_sync: 'ஒத்திசைவு கண்காணிப்பு',
    },

    // Connection & Status
    online: 'இணையம் உள்ளது',
    offline: 'ஆஃப்லைன் (உள்ளூர் சேமிப்பு)',
    listening: 'கேட்கிறது...',
    speaking: 'பேசுகிறது...',
    waitingToSync: 'ஒத்திசைக்க காத்திருக்கிறது',
    synced: 'ஒத்திசைக்கப்பட்டது',
    syncNow: 'இப்போது ஒத்திசைக்கவும்',
    simulatedSyncBadge: 'மாதிரி ஒத்திசைவு முறை (உள்ளூர் சேமிப்பு)',
    voiceUnavailableBanner: 'இந்த சாதனத்தில் தமிழ் குரல் இல்லை — திரையில் படிக்கவும்',
    recognitionOfflineWarning: 'குரல் எழுத்து மாற்றம் இணையம் இல்லாமல் இயங்காது. ஆடியோ பதிவாக சேமிக்கப்படும்.',
    unsupportedSpeechBanner: 'பேச்சு மருத்துவப் பதிவாகப் புரியவில்லை. தெளிவாகச் சொல்லவும் அல்லது தட்டித் தேர்ந்தெடுக்கவும்.',

    // Home / Overview
    greetingShort: 'ASHA Udhavi. உங்கள் வீட்டுப் பார்வையைச் சொல்லுங்கள்.',
    greetingBanner: 'வணக்கம்! மைக் பட்டனைத் தட்டி உங்கள் பார்வையைச் சொல்லுங்கள்.',
    tapMicToSpeak: 'பேச மைக் தட்டவும்',
    tapMicToStop: 'நிறுத்த மீண்டும் தட்டவும்',
    askQuestionHint: 'அல்லது கேள்வி கேட்க மைக் பயன்படுத்தவும்',
    todaysOverview: 'இன்றைய செயல்பாட்டுச் சுருக்கம்',
    totalHouseholds: 'மொத்த குடும்பங்கள்',
    visitsCompleted: 'முடிந்த பார்வைகள்',
    pendingFollowups: 'நிலுவை பின்தொடர்தல்',
    highRiskCases: 'அதிக ஆபத்து',
    todaysReminders: 'இன்றைய நினைவூட்டல்கள்',
    noRemindersToday: 'இன்று நிலுவை நினைவூட்டல்கள் இல்லை.',
    markDone: 'முடிந்தது',
    confirmByVoice: 'குரலால் உறுதி செய்',
    quickQuestionsTitle: 'விரைவு குரல் கேள்விகள்',
    quickQuestionPrompts: [
      'இந்த வாரம் எந்த கர்ப்பிணிகளுக்கு பார்வை உள்ளது?',
      'எந்த பச்சிளம் குழந்தைக்கு பார்வை தேவை?',
      'யாருக்கு TB மருந்து நிலுவையில் உள்ளது?',
      'நிலுவையில் உள்ள குடும்பங்கள் யாவை?',
      'இந்த மாதம் எத்தனை பார்வைகள் முடிந்தன?',
      'அதிக ஆபத்து வழக்குகளைக் காட்டு',
    ],

    // Categories
    categories: {
      pregnancy: 'கர்ப்பிணி',
      newborn: 'பச்சிளம் குழந்தை',
      tb: 'TB சிகிச்சை',
      general: 'பொது சுகாதாரம்',
    },

    // Record Workflow
    recordTitle: 'குரல் பார்வைப் பதிவு',
    stepPromptSpeak: 'வீட்டுப் பார்வையைப் பற்றிச் சொல்லுங்கள்.',
    recordingStatusListening: 'பேசவும்... பேச்சு முடிந்ததும் தானாக நிற்கும்',
    recordingStatusFallback: 'ஆடியோ பதிவு செய்யப்படுகிறது (பின்னர் எழுத்து மாற்றம் செய்யப்படும்)',
    liveTranscriptLabel: 'நேரடி எழுத்து:',
    emptyTranscript: 'இன்னும் பேச்சு கேட்கவில்லை...',
    startRecording: 'பதிவைத் தொடங்கு',
    stopRecording: 'பதிவை நிறுத்து',
    useAudioFallback: 'ஆடியோவாக பதிவு செய் (பின்னர் எழுத)',
    pendingTranscriptBadge: 'எழுத்து மாற்றம் நிலுவையில்',
    pendingAudioSavedMsg: 'ஆடியோ தற்காலிகமாக சேமிக்கப்பட்டது. உறுதிப்படுத்தும் வரை சுகாதார பதிவாக சேர்க்கப்படாது.',

    // Matching & Clarification
    ambiguousTitle: 'சரியான குடும்பத்தைத் தேர்ந்தெடுக்கவும்',
    ambiguousSubtitle: 'ஒரே மாதிரியான பெயர்கள் உள்ளன. கீழே சரியான நபரைத் தொடவும்:',
    unknownHouseholdTitle: 'குடும்பம் அடையாளம் காணப்படவில்லை',
    unknownHouseholdSpeak: 'பெயர் புரியவில்லை. குடும்பத்தின் பெயரைத் தேர்ந்தெடுக்கவும்.',
    repeatPromptTitle: 'தெளிவாக மீண்டும் சொல்லவும்',
    repeatPromptSpeak: 'தெளிவாக இல்லை. தயவுசெய்து மீண்டும் சொல்லவும்.',
    tryVoiceAgain: 'மீண்டும் குரலில் சொல்லவும்',
    tapChoicesFallbackTitle: 'தட்டித் தேர்ந்தெடுக்கவும்',
    tapChoicesFallbackSubtitle: 'கீழே உள்ள விருப்பங்களைத் தொடவும்:',

    // Missing / Invalid field prompts
    missingFieldTitle: 'கூடுதல் தகவல் தேவை',
    askBpPrompt: 'ரத்த அழுத்தம் (BP) எவ்வளவு? சொல்லுங்கள் அல்லது தொடவும்.',
    askPregnancyMonthPrompt: 'கர்ப்ப மாதம் எத்தனை? (1 முதல் 10)',
    askBabyFeedingPrompt: 'குழந்தை பால் குடிக்கிறதா?',
    askTbMissedPrompt: 'எத்தனை நாட்கள் TB மாத்திரை தவறியது?',
    askSymptomsPrompt: 'ஏதேனும் அறிகுறிகள் உள்ளதா?',
    invalidBpMsg: 'BP மதிப்பு தவறாக உள்ளது (மேல் 60–250, கீழ் 30–150 இருக்க வேண்டும்). தயவுசெய்து சரிசெய்யவும்.',
    invalidPregnancyMonthMsg: 'கர்ப்ப மாதம் 1 முதல் 10க்குள் இருக்க வேண்டும்.',

    // Confirmation & Correction
    confirmCardTitle: 'தகவலை உறுதிப்படுத்தவும்',
    confirmCardQuestion: 'இது சரியா?',
    confirmSpokenSuffix: 'இது சரியா? ஆம் அல்லது இல்லை சொல்லவும்.',
    btnYesConfirm: 'ஆம், சரி (சேமி)',
    btnNoCorrect: 'இல்லை, திருத்த வேண்டும்',
    whichFieldCorrectTitle: 'எந்த தகவலைத் திருத்த வேண்டும்?',
    whichFieldCorrectSpeak: 'எந்த தகவலைத் திருத்த வேண்டும்?',
    speakCorrectionPrompt: 'புதிய மதிப்பைச் சொல்லுங்கள் அல்லது கீழே தொடவும்:',
    fieldLabels: {
      patient: 'பெயர்',
      category: 'பிரிவு',
      pregnancy_month: 'கர்ப்ப மாதம்',
      bp: 'ரத்த அழுத்தம் (BP)',
      symptoms: 'அறிகுறிகள்',
      iron_tablet: 'இரும்புச்சத்து மாத்திரை',
      baby_feeding: 'குழந்தை பால் குடித்தல்',
      tb_missed_doses: 'தவறிய TB மருந்து நாட்கள்',
      follow_up_days: 'அடுத்த பார்வை',
    },
    ironTaken: 'எடுத்தார்',
    ironNotTaken: 'எடுக்கவில்லை',
    feedingNormal: 'நன்றாக குடிக்கிறது',
    feedingNotFeeding: 'குடிக்கவில்லை',
    noSymptoms: 'அறிகுறி இல்லை',
    monthsUnit: 'மாதம்',
    daysUnit: 'நாட்கள்',
    savedSuccessMsg: 'சேமிக்கப்பட்டது. அடுத்த பார்வை 7 நாட்களில்.',
    savedSuccessShort: 'பதிவு செய்யப்பட்டது.',
    duplicateWarning: 'இதே பதிவு சமீபத்தில் சேமிக்கப்பட்டுள்ளது. நகல் தவிர்க்கப்பட்டது.',

    symptomLabels: {
      headache: 'தலைவலி',
      fever: 'காய்ச்சல்',
      bleeding: 'ரத்தப்போக்கு',
      fits: 'வலிப்பு',
      swelling: 'வீக்கம்',
      dizziness: 'தலைசுற்றல்',
      cough: 'இருமல்',
      none: 'இல்லை',
    },

    // High Risk & Referrals
    highRiskTitle: 'அதிக ஆபத்து (HIGH RISK)',
    highRiskSpoken: 'அதிக ஆபத்து. இன்று PHC க்கு அனுப்பவும்.',
    highRiskRecommendation: 'இன்றே அருகிலுள்ள ஆரம்ப சுகாதார நிலையத்திற்கு (PHC) பரிந்துரைக்கவும்.',
    call108Button: '108 அவசர உதவி அழைப்பு',
    call108Notice: 'பணியாளர் தட்டினால் மட்டுமே 108 அழைப்பு திறக்கும்.',
    acknowledgeAlert: 'புரிந்தது, தொடரவும்',
    clinicalReviewNote: 'மாதிரி விதிகள்: களப் பயன்பாட்டிற்கு முன் தகுதியான மருத்துவர் ஆய்வு அவசியம்.',
    referralStatuses: {
      new: 'புதியது',
      acknowledged: 'ஏற்கப்பட்டது',
      referred: 'PHC பரிந்துரைக்கப்பட்டது',
      follow_up_pending: 'பின்தொடர்தல் நிலுவை',
      resolved: 'தீர்க்கப்பட்டது',
    },
    riskReasons: {
      PREGNANCY_HIGH_BP: 'கர்ப்ப கால BP பரிந்துரை அளவை (140/90) விட அதிகமாக உள்ளது.',
      PREGNANCY_BLEEDING: 'கர்ப்ப கால ரத்தப்போக்கு தெரிவிக்கப்பட்டுள்ளது.',
      PREGNANCY_FITS: 'கர்ப்ப கால வலிப்பு தெரிவிக்கப்பட்டுள்ளது.',
      NEWBORN_NOT_FEEDING: 'பச்சிளம் குழந்தை பால் குடிக்கவில்லை எனத் தெரிவிக்கப்பட்டுள்ளது.',
      GENERAL_PROLONGED_FEVER: '3 நாட்களுக்கு மேல் காய்ச்சல் உள்ளது.',
      TB_MISSED_DOSES: 'தொடர்ந்து 2 அல்லது அதற்கு மேற்பட்ட நாட்கள் TB மாத்திரை தவறியுள்ளது.',
    },

    // Households & Pending Audio
    householdsTitle: 'குடும்பப் பதிவேடு',
    searchByVoice: 'பெயரைச் சொல்லித் தேடவும்',
    lastVisitLabel: 'கடைசி பார்வை',
    nextVisitLabel: 'அடுத்த பார்வை',
    recordVisitFor: 'பார்வை பதிவு செய்',
    viewProfile: 'சுயவிவரம்',
    registerHousehold: 'புதிய குடும்பம் பதிவு',
    pendingAudioTitle: 'எழுத்து மாற்றம் காத்திருக்கும் ஆடியோ',
    transcribeAndConfirm: 'உரை சேர்த்து உறுதிப்படுத்து',
    deleteAudio: 'நீக்கு',
    manualTranscriptPrompt: 'ஆடியோவைக் கேட்டு பேசியதைத் தேர்ந்தெடுக்கவும் அல்லது குரலில் மீண்டும் சொல்லவும்:',

    // Reports & Export
    reportsTitle: 'மாதாந்திர அறிக்கை',
    thisMonthVisits: 'மொத்த பார்வைகள்',
    completedVisits: 'முடிந்த பார்வைகள்',
    pendingEntries: 'நிலுவை பதிவுகள்',
    highRiskReferrals: 'அதிக ஆபத்து பரிந்துரைகள்',
    awaitingSyncCount: 'ஒத்திசைக்க காத்திருப்பவை',
    incentiveEligible: 'ஊக்கத்தொகைக்கு தகுதியானவை (மாதிரி)',
    incentivePending: 'ஊக்கத்தொகை நிலுவை (மாதிரி)',
    incentiveDisclaimer: 'மாதிரி விதிகள் மட்டுமே. அதிகாரப்பூர்வ ஊக்கத்தொகை விதிகள் மாநில சுகாதார வழிகாட்டலைப் பொறுத்தது.',
    visitHistory: 'பார்வை வரலாறு',
    referralHistory: 'பரிந்துரை வரலாறு',
    syncStatusTitle: 'ஒத்திசைவு நிலை',
    demoDataControls: 'மாதிரி தரவு மேலாண்மை',
    resetDemoData: 'மாதிரி தரவை மீட்டமை',
    clearAllData: 'அனைத்து தரவையும் அழி',
    dataClearedMsg: 'உள்ளூர் தரவு அழிக்கப்பட்டது.',
    exportCsvBtn: 'CSV பதிவிறக்கு',
    printPdfBtn: 'அச்சிடு / PDF',

    // Errors & Recovery
    errors: {
      micDenied: 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. தட்டித் தேர்வு செய்யவும் அல்லது உலாவி அமைப்பில் அனுமதி வழங்கவும்.',
      noMic: 'மைக்ரோஃபோன் கிடைக்கவில்லை. கீழே உள்ள தட்டும் விருப்பங்களைப் பயன்படுத்தவும்.',
      speechUnavailable: 'இந்த உலாவியில் குரல் எழுத்து மாற்றம் இல்லை. ஆடியோ பதிவு அல்லது தட்டும் முறையைப் பயன்படுத்தவும்.',
      networkDisconnected: 'இணையம் துண்டிக்கப்பட்டது. பதிவுகள் உள்ளூரில் பாதுகாப்பாக சேமிக்கப்படும்.',
      speechError: 'குரல் பதிவில் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.',
      storageError: 'சாதன சேமிப்பில் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.',
      syncFailed: 'ஒத்திசைவு தோல்வியடைந்தது. பதிவுகள் உள்ளூரில் பாதுகாப்பாக உள்ளன.',
    },
    recoverTapMode: 'தட்டும் முறைக்கு மாறு',
    recoverRetry: 'மீண்டும் முயற்சி செய்',

    queryResponses: {
      pregnantDueThisWeek: (names) =>
        names.length
          ? `இந்த வாரம் ${names.length} கர்ப்பிணிகள்: ${names.join(', ')}.`
          : 'இந்த வாரம் கர்ப்பிணி பார்வை நிலுவை இல்லை.',
      newbornsNeedVisit: (names) =>
        names.length
          ? `பார்வை தேவைப்படும் குழந்தைகள்: ${names.join(', ')}.`
          : 'பச்சிளம் குழந்தை பார்வை நிலுவை இல்லை.',
      tbDoseDue: (names) =>
        names.length
          ? `TB மருந்து நிலுவை: ${names.join(', ')}.`
          : 'TB மருந்து நிலுவை இல்லை.',
      pendingFollowups: (names) =>
        names.length
          ? `${names.length} குடும்பங்களில் பின்தொடர்தல் நிலுவை: ${names.join(', ')}.`
          : 'நிலுவை பின்தொடர்தல் இல்லை.',
      visitsThisMonth: (count) => `இந்த மாதம் ${count} பார்வைகள் முடிந்துள்ளன.`,
      highRiskCases: (names) =>
        names.length
          ? `${names.length} அதிக ஆபத்து வழக்குகள்: ${names.join(', ')}.`
          : 'தற்போது அதிக ஆபத்து வழக்குகள் இல்லை.',
      unknownQuery: 'கேள்வி புரியவில்லை. கீழே உள்ள கேள்விகளில் ஒன்றைத் தொடவும்.',
    },
  },

  hi: {
    appName: 'ASHA Udhavi',
    appSubtitle: 'आवाज़-संचालित ग्रामीण स्वास्थ्य संचालन मंच',
    selectLanguageTitle: 'भाषा चुनें',
    selectLanguageSubtitle: 'ASHA Udhavi शुरू करने के लिए अपनी भाषा दबाएं',
    switchLanguage: 'தமிழ்',
    switchLanguageLabel: 'भाषा बदलें: தமிழ்',

    signInTitle: 'कार्यकर्ता लॉगिन',
    signInSubtitle: 'अपना खाता दर्ज करें या डेमो प्रोफ़ाइल चुनें',
    usernameLabel: 'यूज़रनेम',
    passwordLabel: 'पासवर्ड',
    signInBtn: 'लॉगिन करें',
    demoQuickLoginTitle: 'त्वरित डेमो प्रोफ़ाइल (स्थानीय मोड)',
    demoModeNotice: 'बैकएंड सर्वर उपलब्ध न होने पर स्थानीय ऑफ़लाइन मोड में काम करता है।',
    backendConnected: 'सर्वर कनेक्टेड',
    localModeBadge: 'स्थानीय ऑफ़लाइन मोड',
    signOut: 'लॉग आउट',
    roles: {
      worker: 'ASHA कार्यकर्ता',
      supervisor: 'सुपरवाइज़र',
      admin: 'एडमिनिस्ट्रेटर',
    },

    navHome: 'होम',
    navRecord: 'दर्ज करें',
    navHouseholds: 'परिवार',
    navReports: 'रिपोर्ट',
    modules: {
      overview: 'कार्य सारांश',
      voice: 'वॉइस असिस्टेंट',
      households: 'परिवार रजिस्टर',
      profile: 'मरीज़ प्रोफ़ाइल',
      visits: 'दौरे के रिकॉर्ड',
      followups: 'फॉलो-अप प्रबंधन',
      referrals: 'हाई-रिस्क रेफरल',
      reports: 'मासिक रिपोर्ट',
      sync: 'सिंक केंद्र',
      sup_dashboard: 'ऑपरेशंस डैशबोर्ड',
      sup_workers: 'ASHA कार्यकर्ता',
      sup_households: 'परिवार प्रबंधन',
      sup_referrals: 'रेफरल निगरानी',
      sup_followups: 'फॉलो-अप निगरानी',
      sup_analytics: 'रिपोर्ट व विश्लेषण',
      sup_quality: 'डेटा गुणवत्ता',
      sup_audit: 'ऑडिट इतिहास',
      adm_users: 'यूज़र प्रबंधन',
      adm_roles: 'भूमिका और अनुमतियां',
      adm_languages: 'भाषा सेटिंग्स',
      adm_risk_rules: 'रिस्क नियम',
      adm_programme: 'कार्यक्रम नियम',
      adm_health: 'सिस्टम स्वास्थ्य',
      adm_sync: 'सिंक निगरानी',
    },

    online: 'इंटरनेट चालू है',
    offline: 'ऑफ़लाइन (फ़ोन में सुरक्षित)',
    listening: 'सुन रही हूँ...',
    speaking: 'बोल रही हूँ...',
    waitingToSync: 'सिंक की प्रतीक्षा में',
    synced: 'सिंक हो गया',
    syncNow: 'अभी सिंक करें',
    simulatedSyncBadge: 'सिमुलेटेड सिंक मोड (स्थानीय स्टोरेज)',
    voiceUnavailableBanner: 'इस फ़ोन में हिन्दी आवाज़ उपलब्ध नहीं है — स्क्रीन पर पढ़ें',
    recognitionOfflineWarning: 'बोलकर लिखना बिना इंटरनेट के नहीं चलता। ऑडियो रिकॉर्डिंग सुरक्षित होगी।',
    unsupportedSpeechBanner: 'बोल स्वास्थ्य रिकॉर्ड के रूप में समझ नहीं आया। साफ़ बोलें या टैप विकल्प चुनें।',

    greetingShort: 'ASHA Udhavi। अपने घर के दौरे के बारे में बताएं।',
    greetingBanner: 'नमस्ते! माइक बटन दबाएं और अपने दौरे की जानकारी बोलें।',
    tapMicToSpeak: 'बोलने के लिए माइक दबाएं',
    tapMicToStop: 'रोकने के लिए फिर दबाएं',
    askQuestionHint: 'या सवाल पूछने के लिए माइक दबाएं',
    todaysOverview: 'आज का कार्य सारांश',
    totalHouseholds: 'कुल परिवार',
    visitsCompleted: 'पूरे हुए दौरे',
    pendingFollowups: 'बाकी फॉलो-अप',
    highRiskCases: 'हाई रिस्क केस',
    todaysReminders: 'आज के रिमाइंडर',
    noRemindersToday: 'आज कोई बाकी रिमाइंडर नहीं है।',
    markDone: 'पूरा हुआ',
    confirmByVoice: 'आवाज़ से पक्का करें',
    quickQuestionsTitle: 'आवाज़ से सवाल पूछें',
    quickQuestionPrompts: [
      'इस हफ्ते किन गर्भवती महिलाओं का दौरा बाकी है?',
      'किस नवजात शिशु को देखने की ज़रूरत है?',
      'किसकी TB की दवा बाकी है?',
      'किन परिवारों का फॉलो-अप बाकी है?',
      'इस महीने मैंने कितने दौरे पूरे किए?',
      'हाई रिस्क केस दिखाएं',
    ],

    categories: {
      pregnancy: 'गर्भावस्था',
      newborn: 'नवजात शिशु',
      tb: 'TB इलाज',
      general: 'सामान्य स्वास्थ्य',
    },

    recordTitle: 'वॉइस दौरा दर्ज करें',
    stepPromptSpeak: 'अपने घर के दौरे के बारे में बताएं।',
    recordingStatusListening: 'बोलिए... चुप होने पर अपने आप रुक जाएगा',
    recordingStatusFallback: 'ऑडियो रिकॉर्ड हो रहा है (लिखना बाकी)',
    liveTranscriptLabel: 'लाइव टेक्स्ट:',
    emptyTranscript: 'अभी कोई आवाज़ नहीं मिली...',
    startRecording: 'रिकॉर्डिंग शुरू करें',
    stopRecording: 'रिकॉर्डिंग रोकें',
    useAudioFallback: 'ऑडियो रिकॉर्ड करें (बाद में लिखें)',
    pendingTranscriptBadge: 'लिखना बाकी (Pending transcript)',
    pendingAudioSavedMsg: 'ऑडियो अस्थायी रूप से सुरक्षित किया गया। पुष्टि के बिना स्वास्थ्य रिकॉर्ड में सेव नहीं होगा।',

    ambiguousTitle: 'सही परिवार चुनें',
    ambiguousSubtitle: 'मिलते-जुलते नाम हैं। सही नाम पर टैप करें:',
    unknownHouseholdTitle: 'परिवार का नाम नहीं मिला',
    unknownHouseholdSpeak: 'नाम समझ नहीं आया। कृपया परिवार चुनें।',
    repeatPromptTitle: 'साफ़ दोबारा बोलें',
    repeatPromptSpeak: 'साफ़ नहीं सुना। कृपया फिर से बोलें।',
    tryVoiceAgain: 'फिर से बोलें',
    tapChoicesFallbackTitle: 'टैप करके चुनें',
    tapChoicesFallbackSubtitle: 'नीचे दिए विकल्पों पर टैप करें:',

    missingFieldTitle: 'और जानकारी चाहिए',
    askBpPrompt: 'BP कितना है? बोलें या नीचे चुनें।',
    askPregnancyMonthPrompt: 'गर्भावस्था का कौन-सा महीना है? (1 से 10)',
    askBabyFeedingPrompt: 'क्या बच्चा दूध पी रहा है?',
    askTbMissedPrompt: 'TB की दवा कितने दिन छूटी?',
    askSymptomsPrompt: 'क्या कोई लक्षण हैं?',
    invalidBpMsg: 'BP संख्या गलत है (ऊपर 60–250, नीचे 30–150 होना चाहिए)। कृपया सही करें।',
    invalidPregnancyMonthMsg: 'गर्भावस्था का महीना 1 से 10 के बीच होना चाहिए।',

    confirmCardTitle: 'जानकारी की पुष्टि करें',
    confirmCardQuestion: 'क्या यह सही है?',
    confirmSpokenSuffix: 'क्या यह सही है? हाँ या नहीं बोलें।',
    btnYesConfirm: 'हाँ, सही है (सेव करें)',
    btnNoCorrect: 'नहीं, सुधारना है',
    whichFieldCorrectTitle: 'कौन-सी जानकारी सुधारनी है?',
    whichFieldCorrectSpeak: 'कौन-सी जानकारी सुधारनी है?',
    speakCorrectionPrompt: 'सही जानकारी बोलें या नीचे टैप करें:',
    fieldLabels: {
      patient: 'नाम',
      category: 'श्रेणी',
      pregnancy_month: 'गर्भावस्था महीना',
      bp: 'BP',
      symptoms: 'लक्षण',
      iron_tablet: 'आयरन की गोली',
      baby_feeding: 'बच्चे का दूध पीना',
      tb_missed_doses: 'छूटी TB खुराक',
      follow_up_days: 'अगला दौरा',
    },
    ironTaken: 'खाई है',
    ironNotTaken: 'नहीं खाई',
    feedingNormal: 'सामान्य दूध पी रहा है',
    feedingNotFeeding: 'दूध नहीं पी रहा',
    noSymptoms: 'कोई लक्षण नहीं',
    monthsUnit: 'महीने',
    daysUnit: 'दिन',
    savedSuccessMsg: 'सुरक्षित हो गया। अगला दौरा 7 दिन में।',
    savedSuccessShort: 'जानकारी सुरक्षित कर दी गई।',
    duplicateWarning: 'यह रिकॉर्ड अभी-अभी सेव हो चुका है। डुप्लीकेट रोका गया।',

    symptomLabels: {
      headache: 'सिरदर्द',
      fever: 'बुखार',
      bleeding: 'खून बहना',
      fits: 'दौरे पड़ना',
      swelling: 'सूजन',
      dizziness: 'चक्कर आना',
      cough: 'खांसी',
      none: 'कोई नहीं',
    },

    highRiskTitle: 'हाई रिस्क (HIGH RISK)',
    highRiskSpoken: 'हाई रिस्क। आज ही PHC भेजें।',
    highRiskRecommendation: 'आज ही नजदीकी प्राथमिक स्वास्थ्य केंद्र (PHC) रेफर करें।',
    call108Button: '108 एम्बुलेंस कॉल करें',
    call108Notice: 'कार्यकर्ता के दबाने पर ही 108 कॉल खुलेगा।',
    acknowledgeAlert: 'समझ गया, आगे बढ़ें',
    clinicalReviewNote: 'प्रोटोटाइप नियम: वास्तविक उपयोग से पहले योग्य डॉक्टर की समीक्षा ज़रूरी है।',
    referralStatuses: {
      new: 'नया',
      acknowledged: 'स्वीकृत',
      referred: 'PHC रेफर किया',
      follow_up_pending: 'फॉलो-अप बाकी',
      resolved: 'सुलझाया गया',
    },
    riskReasons: {
      PREGNANCY_HIGH_BP: 'गर्भावस्था में BP निर्धारित सीमा (140/90) से अधिक है।',
      PREGNANCY_BLEEDING: 'गर्भावस्था में रक्तस्राव (खून बहना) बताया गया है।',
      PREGNANCY_FITS: 'गर्भावस्था में दौरे पड़ने की जानकारी दी गई है।',
      NEWBORN_NOT_FEEDING: 'नवजात शिशु दूध नहीं पी रहा है।',
      GENERAL_PROLONGED_FEVER: '3 दिन से अधिक समय से बुखार है।',
      TB_MISSED_DOSES: 'लगातार 2 या अधिक दिन TB की दवा छूटी है।',
    },

    householdsTitle: 'परिवार रजिस्टर',
    searchByVoice: 'नाम बोलकर खोजें',
    lastVisitLabel: 'पिछला दौरा',
    nextVisitLabel: 'अगला दौरा',
    recordVisitFor: 'दौरा दर्ज करें',
    viewProfile: 'प्रोफ़ाइल देखें',
    registerHousehold: 'नया परिवार जोड़ें',
    pendingAudioTitle: 'लिखने के लिए बाकी ऑडियो',
    transcribeAndConfirm: 'लिखें और पुष्टि करें',
    deleteAudio: 'हटाएं',
    manualTranscriptPrompt: 'ऑडियो सुनें और सही जानकारी चुनें या फिर से बोलें:',

    reportsTitle: 'मासिक रिपोर्ट',
    thisMonthVisits: 'कुल दौरे',
    completedVisits: 'पूरे हुए दौरे',
    pendingEntries: 'बाकी प्रविष्टियाँ',
    highRiskReferrals: 'हाई रिस्क रेफरल',
    awaitingSyncCount: 'सिंक के लिए बाकी',
    incentiveEligible: 'प्रोत्साहन राशि योग्य (प्रोटोटाइप)',
    incentivePending: 'प्रोत्साहन राशि बाकी (प्रोटोटाइप)',
    incentiveDisclaimer: 'कॉन्फ़िगर करने योग्य नियम। आधिकारिक प्रोत्साहन भुगतान राज्य स्वास्थ्य दिशानिर्देशों के अधीन है।',
    visitHistory: 'दौरे का इतिहास',
    referralHistory: 'रेफरल इतिहास',
    syncStatusTitle: 'सिंक स्थिति',
    demoDataControls: 'डेमो डेटा प्रबंधन',
    resetDemoData: 'डेमो डेटा रीसेट करें',
    clearAllData: 'सारा डेटा मिटाएं',
    dataClearedMsg: 'स्थानीय डेटा हटा दिया गया।',
    exportCsvBtn: 'CSV डाउनलोड करें',
    printPdfBtn: 'प्रिंट / PDF',

    errors: {
      micDenied: 'माइक की अनुमति नहीं मिली। नीचे टैप विकल्प उपयोग करें या ब्राउज़र में माइक अनुमति दें।',
      noMic: 'माइक उपलब्ध नहीं है। नीचे टैप करके दर्ज करें।',
      speechUnavailable: 'इस ब्राउज़र में स्पीच पहचान उपलब्ध नहीं है। ऑडियो रिकॉर्ड या टैप विकल्प उपयोग करें।',
      networkDisconnected: 'इंटरनेट बंद है। जानकारी फ़ोन में सुरक्षित सेव होगी।',
      speechError: 'आवाज़ समझने में त्रुटि हुई। कृपया फिर कोशिश करें।',
      storageError: 'फ़ोन स्टोरेज में त्रुटि हुई। फिर प्रयास करें।',
      syncFailed: 'सिंक नहीं हो सका। रिकॉर्ड फ़ोन में सुरक्षित हैं।',
    },
    recoverTapMode: 'टैप विकल्प खोलें',
    recoverRetry: 'फिर कोशिश करें',

    queryResponses: {
      pregnantDueThisWeek: (names) =>
        names.length
          ? `इस हफ्ते ${names.length} गर्भवती महिलाएं बाकी: ${names.join(', ')}।`
          : 'इस हफ्ते किसी गर्भवती का दौरा बाकी नहीं है।',
      newbornsNeedVisit: (names) =>
        names.length
          ? `इन नवजात शिशुओं का दौरा बाकी है: ${names.join(', ')}।`
          : 'किसी नवजात शिशु का दौरा बाकी नहीं है।',
      tbDoseDue: (names) =>
        names.length
          ? `TB दवा बाकी: ${names.join(', ')}।`
          : 'किसी की TB दवा बाकी नहीं है।',
      pendingFollowups: (names) =>
        names.length
          ? `${names.length} परिवारों का फॉलो-अप बाकी: ${names.join(', ')}।`
          : 'कोई फॉलो-अप बाकी नहीं है।',
      visitsThisMonth: (count) => `इस महीने ${count} दौरे पूरे हुए हैं।`,
      highRiskCases: (names) =>
        names.length
          ? `${names.length} हाई रिस्क केस: ${names.join(', ')}।`
          : 'अभी कोई हाई रिस्क केस नहीं है।',
      unknownQuery: 'सवाल समझ नहीं आया। नीचे दिए गए सवालों में से एक चुनें।',
    },
  },
};

export function t(lang, path) {
  const dict = translations[lang] || translations.ta;
  const parts = path.split('.');
  let cur = dict;
  for (const p of parts) {
    if (cur && Object.prototype.hasOwnProperty.call(cur, p)) {
      cur = cur[p];
    } else {
      return path;
    }
  }
  return cur;
}
