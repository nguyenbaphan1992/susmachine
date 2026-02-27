import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'npm:@supabase/supabase-js@2'

console.log("Hello from send-due-alerts!")

Deno.serve(async (req) => {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // 1. Get enabled alert settings
    const { data: settings, error: settingsError } = await supabase
      .from('alert_settings')
      .select('*')
      .eq('enabled', true)

    if (settingsError) throw settingsError
    if (!settings || settings.length === 0) {
      return new Response(JSON.stringify({ message: "No enabled alert settings found." }), {
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const results = []

    // 2. Process each setting
    for (const setting of settings) {
      const targetDate = new Date(today)
      targetDate.setDate(today.getDate() + setting.days_before)
      
      const targetDateStr = targetDate.toISOString().split('T')[0] // YYYY-MM-DD format for comparison

      // Find assets due on targetDate for this site_id
      const { data: assets, error: assetsError } = await supabase
        .from('assets')
        .select('id, asset_code, model, next_due_date')
        .eq('site_id', setting.site_id)
        .eq('next_due_date', targetDateStr)

      if (assetsError) throw assetsError
      if (!assets || assets.length === 0) continue

      for (const asset of assets) {
        // Check if we already logged this alert today to prevent duplicates
        const { data: existingLog } = await supabase
          .from('alert_logs')
          .select('id')
          .eq('asset_id', asset.id)
          .eq('due_date', targetDateStr)
          .eq('recipient_email', setting.recipient_email)
          .maybeSingle()

        if (existingLog) {
          console.log(`Alert already sent for asset ${asset.asset_code} to ${setting.recipient_email}`)
          continue
        }

        // Mock sending email
        console.log(`[EMAIL SEND MOCK] To: ${setting.recipient_email}`)
        console.log(`[EMAIL SEND MOCK] Subject: Upcoming Equipment Calibration Due: ${asset.asset_code}`)
        console.log(`[EMAIL SEND MOCK] Body: Asset ${asset.asset_code} (${asset.model || 'Unknown'}) is due for calibration on ${targetDateStr}.`)

        // Insert log
        const { error: logError } = await supabase
          .from('alert_logs')
          .insert({
            asset_id: asset.id,
            due_date: targetDateStr,
            recipient_email: setting.recipient_email,
            sent_at: new Date().toISOString()
          })

        if (logError) {
          console.error(`Failed to insert log for asset ${asset.asset_code}:`, logError)
        } else {
          results.push({
            asset_code: asset.asset_code,
            recipient: setting.recipient_email,
            due_date: targetDateStr
          })
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, processed: results }),
      { headers: { "Content-Type": "application/json" } }
    )

  } catch (err) {
    console.error(err)
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    })
  }
})
