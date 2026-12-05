# MyTraining
## iPhone

Il progetto Xcode si genera con `cd ios` e `xcodegen generate`. Include lo stesso
`index.html` usato su Android, nel bundle iOS con il nome della risorsa già
utilizzato dalle versioni precedenti. Il bundle ID rimane `com.mytraining.ruoss`.

Per abilitare le notifiche remote in una build firmata, registra l'app iOS
con questo bundle ID nel progetto Firebase e configura la chiave APNs in
Firebase Console. Aggiungi `GoogleService-Info.plist` in `ios/RUOSS` prima
di generare il progetto. In Xcode seleziona il team Apple che possiede
l'App ID e abilita la capability Push Notifications. Il profilo di
distribuzione deve includere l'entitlement APNs. Conserva la chiave APNs
e i materiali di firma fuori dal repository.

La build di CI genera un'app simulatore e un archivio iPhone non firmato.
I timer e le notifiche locali sono disponibili anche senza il plist Firebase.
