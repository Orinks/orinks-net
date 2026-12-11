import { describe, expect, test } from "vitest";
import { presenceLine } from "@/lib/freight-fate-drivers-i18n";

// Every shape the game sends (discord_presence.rs and the states' presence()).
describe("a driver's status line in another language", () => {
  test("a haul: route, cargo, progress, tractor and radio, one sentence each", () => {
    expect(presenceLine("es", "Driving: Provo, Utah to Wells, Nevada", "general freight, 10% there, aero cruiser, listening to KSL 102.7: Song - Artist"))
      .toBe("Conduciendo de Provo, Utah a Wells, Nevada. Lleva carga general. Ha recorrido el 10\u00a0% del trayecto. Tractor: crucero aerodinámico. Escuchando KSL 102.7: Song - Artist.");
    expect(presenceLine("es", "Stopped to Wells, Nevada", "55% there")).toBe("Detenido en el camino hacia Wells, Nevada. Ha recorrido el 55\u00a0% del trayecto.");
    expect(presenceLine("es", "Driving a route", "")).toBe("Conduciendo una ruta.");
  });

  test("Japanese sentences are joined without spaces", () => {
    expect(presenceLine("ja", "Driving: Provo, Utah to Wells, Nevada", "general freight, 10% there"))
      .toBe("Provo, Utah から Wells, Nevada へ運転中です。一般貨物を運んでいます。道のりの 10% まで来ています。");
  });

  test("empty to a pickup, the dock, a delivery and the terminal", () => {
    expect(presenceLine("es", "Driving empty to a pickup in Ogden, Utah", "Picking up bulk materials, 40% there"))
      .toBe("Conduciendo vacío hacia una recogida en Ogden, Utah. Va a recoger materiales a granel. Ha recorrido el 40\u00a0% del trayecto.");
    expect(presenceLine("es", "Loading at the dock", "general freight for Boise, Idaho"))
      .toBe("Cargando en el muelle. Carga: carga general, con destino a Boise, Idaho.");
    expect(presenceLine("es", "Delivering", "general freight to Boise, Idaho")).toBe("Entregando carga general en Boise, Idaho.");
    expect(presenceLine("es", "At the terminal", "Provo, Utah service area")).toBe("En la terminal. En la zona de servicio de Provo, Utah.");
    expect(presenceLine("es", "At the terminal", "")).toBe("En la terminal.");
  });

  test("paused, resting and pulled over keep the haul's detail", () => {
    expect(presenceLine("es", "Paused", "general freight, 10% there, listening to KSL")).toBe("En pausa. Lleva carga general. Ha recorrido el 10\u00a0% del trayecto. Escuchando KSL.");
    expect(presenceLine("es", "Paused", "general freight for Boise, Idaho")).toBe("En pausa. Carga: carga general, con destino a Boise, Idaho.");
    expect(presenceLine("es", "Resting at a stop", "general freight, 10% there")).toBe("Descansando en una parada. Lleva carga general. Ha recorrido el 10\u00a0% del trayecto.");
    expect(presenceLine("es", "Pulled over", "")).toBe("Parado por la policía.");
  });

  test("a line in a shape it does not know is left for the page to show in English", () => {
    expect(presenceLine("es", "Juggling", "")).toBeNull();
    expect(presenceLine("es", "Driving: A to B to C", "")).toBeNull();
    expect(presenceLine("es", "Driving to Boise, Idaho", "moon rocks, 10% there")).toBeNull();
    expect(presenceLine("es", "Driving to Boise, Idaho", "general freight, 10% there, a spaceship")).toBeNull();
    expect(presenceLine("en", "Driving to Boise, Idaho", "")).toBeNull();
  });
});
