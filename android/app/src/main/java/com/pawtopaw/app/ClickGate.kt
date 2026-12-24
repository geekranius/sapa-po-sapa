package com.pawtopaw.app

/* Jedan pritisak tipke za glasnoću = jedan klik. Sustav dok se tipka drži šalje ponavljanja (smjer ±1), a na otpuštanje
   smjer 0. Prijelaz s jedne na drugu tipku uvijek je novi pritisak (svaka može imati svoj kliker).
   Neki mobiteli otpuštanje ne jave: dok ga ne vidimo, novim pritiskom smatramo razmak od barem 90 ms. */
class ClickGate {
    private var sawRelease = false
    private var held = false
    private var dir = 0
    private var last = Long.MIN_VALUE / 2

    fun press(direction: Int, at: Long): Boolean {
        if (direction == 0) { sawRelease = true; held = false; return false }
        val gap = at - last; last = at
        val repeat = direction == dir && (if (sawRelease) held && gap < 1000 else gap < 90)
        held = true; dir = direction
        return !repeat
    }
}

/* Koja tipka okida koji kliker (samo s dva klikera; s jednim svaka tipka klikne). Redoslijed kao clk_keys u strings.xml. */
object ClickKeys {
    const val YES = "yes"; const val NO = "no"; const val OFF = "off"
    val DEFAULTS = linkedMapOf("up" to YES, "down" to NO, "play" to YES, "next" to YES, "prev" to NO)
    /* što se klikne: YES, NO ili OFF (tipka ne radi ništa) */
    fun kind(two: Boolean, choice: String?, key: String): String =
        if (!two) YES else choice?.takeIf { it == YES || it == NO || it == OFF } ?: DEFAULTS.getValue(key)
}
