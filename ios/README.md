# Calma para iPhone · iOS 17+

Proyecto SwiftUI independiente de la web. No envía la selección a Firebase ni importa estadísticas de ejemplo. Guarda en el teléfono los identificadores opacos de la última selección utilizada y hasta 300 sesiones completas. Las estadísticas muestran minutos de sesiones programadas que terminaron, no tiempo de pantalla medido ni ahorro comprobado.

## Instalación de desarrollo

1. En un Mac con Xcode y Homebrew, abre Terminal en esta carpeta y ejecuta los comandos siguientes.

```sh
brew install xcodegen
xcodegen generate
open Calma.xcodeproj
```

2. En los ajustes del proyecto, adapta CALMA_ID a un identificador único si hace falta. En Signing & Capabilities selecciona tu equipo de Apple Developer en Calma y Monitor, con firma automática y Family Controls en ambos.
3. Conecta un iPhone de pruebas, habilita el modo desarrollador y ejecuta el esquema Calma. Autoriza Tiempo de uso y marca apps individuales. No selecciones solo categorías.
4. Para TestFlight o App Store solicita [Family Controls para distribución](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement) para ambos identificadores. Se necesita también el icono de distribución.

## Pruebas pendientes en un iPhone físico

- Deniega el permiso y verifica que no se pueda iniciar. Autoriza después desde Ajustes.
- Elige una app prescindible, inicia 15 minutos y comprueba la pantalla de bloqueo de iOS en esa app y acceso normal a otra. El bloqueo afecta también a mensajes y otras secciones.
- Cierra Calma. Comprueba que al volver a usar el dispositivo después del final la extensión retira el bloqueo. Los avisos de Device Activity dependen del sistema y pueden retrasarse. Si persiste, abre Calma para que revise el vencimiento.
- Inicia otra sesión y pulsa Terminar antes. Comprueba los diez segundos, cancelar la salida y volver a solicitarla. Al salir antes no debe sumar minutos.
- Prueba cambio de día y revocación del permiso. Si necesitas retirar las restricciones manualmente, revoca el acceso de Calma en Ajustes → Tiempo de uso.

La autorización individual se puede revocar. La app no intercepta gestos ni distingue Reels de mensajes. Los límites, retos y recompensas de la web no se sincronizan con esta versión.
