param(
    [Parameter(Mandatory = $true)][string]$Template,
    [string]$DataFile,
    [string]$PdfFile
)

$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSEdition -ne 'Desktop' -or -not [Environment]::Is64BitProcess) {
    throw 'Use 64-bit Windows PowerShell with the SAP Crystal Reports for Visual Studio runtime.'
}

Add-Type -AssemblyName System.Data
foreach ($assembly in @('CrystalDecisions.Shared', 'CrystalDecisions.CrystalReports.Engine')) {
    [void][Reflection.Assembly]::Load("$assembly, Version=13.0.4000.0, Culture=neutral, PublicKeyToken=692fbea5521e1304")
}
$schema = Join-Path $PSScriptRoot 'SmartShopCrystalReport.xsd'
$reportPath = (Resolve-Path -LiteralPath $Template).ProviderPath
$settings = New-Object System.Xml.XmlReaderSettings
$settings.DtdProcessing = [System.Xml.DtdProcessing]::Prohibit
$settings.XmlResolver = $null
$settings.MaxCharactersInDocument = 32MB
$data = New-Object System.Data.DataSet
$data.ReadXmlSchema($schema)
$inputStream = if ($DataFile) {
    [IO.File]::OpenRead((Resolve-Path -LiteralPath $DataFile).ProviderPath)
} else {
    [Console]::OpenStandardInput()
}
$reader = [Xml.XmlReader]::Create($inputStream, $settings)
try {
    [void]$data.ReadXml($reader, [System.Data.XmlReadMode]::IgnoreSchema)
} finally {
    $reader.Dispose()
    $inputStream.Dispose()
}
if ($data.Tables['ShopReportRows'].Rows.Count -eq 0) {
    throw 'The XML file must contain SmartShop report rows.'
}

$report = New-Object CrystalDecisions.CrystalReports.Engine.ReportDocument
try {
    $report.Load($reportPath)
    $report.SetDataSource($data)
    $format = [CrystalDecisions.Shared.ExportFormatType]::PortableDocFormat
    if ($PdfFile) {
        $destination = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($PdfFile)
        $report.ExportToDisk($format, $destination)
    } else {
        $pdf = $report.ExportToStream($format)
        try {
            $output = [Console]::OpenStandardOutput()
            $pdf.CopyTo($output)
            $output.Flush()
        } finally {
            $pdf.Dispose()
        }
    }
} finally {
    $report.Close()
    $report.Dispose()
}
