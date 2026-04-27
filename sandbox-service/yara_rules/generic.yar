rule EICAR_Test_File {
    meta:
        description = "EICAR anti-virus test file"
        author = "sandbox-service"
        severity = "low"
    strings:
        $eicar = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"
    condition:
        $eicar at 0
}

rule Suspicious_PowerShell_Encoded {
    meta:
        description = "PowerShell with encoded command"
        severity = "medium"
    strings:
        $enc1 = "-EncodedCommand" ascii nocase
        $enc2 = "-enc " ascii nocase
        $enc3 = "FromBase64String" ascii nocase
    condition:
        any of them
}

rule Suspicious_VBA_AutoOpen {
    meta:
        description = "VBA macro with auto-execution"
        severity = "medium"
    strings:
        $auto1 = "AutoOpen" ascii nocase
        $auto2 = "Auto_Open" ascii nocase
        $auto3 = "Document_Open" ascii nocase
        $auto4 = "Workbook_Open" ascii nocase
    condition:
        any of them
}

rule Suspicious_PE_Packed {
    meta:
        description = "Potentially packed PE executable (high entropy section)"
        severity = "low"
    strings:
        $mz = { 4D 5A }
        $upx = "UPX!" ascii
    condition:
        $mz at 0 and $upx
}
