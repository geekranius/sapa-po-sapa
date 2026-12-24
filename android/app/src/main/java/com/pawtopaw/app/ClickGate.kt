package com.pawtopaw.app

/* Jedan pritisak tipke za glasnoću = jedan klik. Sustav dok se tipka drži šalje ponavljanja (smjer ±1), a na otpuštanje
   smjer 0. Neki mobiteli otpuštanje ne jave: dok ga ne vidimo, novim pritiskom smatramo razmak od barem 90 ms. */
class ClickGate {
    private var sawRelease = false
    private var held = false
    private var last = Long.MIN_VALUE / 2

    fun press(direction: Int, at: Long): Boolean {
        if (direction == 0) { sawRelease = true; held = false; return false }
        val gap = at - last; last = at
        val repeat = if (sawRelease) held && gap < 1000 else gap < 90
        held = true
        return !repeat
    }
}
