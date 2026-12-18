from pathlib import Path
import json
root=Path(__file__).resolve().parent
pages=json.loads((root/'pages.json').read_text())
copy=[
('Your performance', 'Open a layer or your Performance Plan.',[
('Tap a layer','The pebble and its label open the same area.'),
('Move into the fabric','The selected colour stays at the edges of each page.'),
('Open your plan','Results, daily actions and appointments come together here.')]),
('Blood results', 'Your measurements, with two distinct range comparisons.',[
('Scan the panel','See the result, units and position for each marker.'),
('Compare both ranges','Standard and performance bands remain separate. A result can be inside one and outside the other.'),
('Open a marker','Tap for full ranges, history and the clinical review.')]),
('Standard and\nperformance', 'Compare your result with the laboratory and draft performance ranges.',[
('Standard reference','The laboratory\'s supplied interval stays visible.'),
('IMULAB performance','An additional range for selected markers, intended to support wellbeing and performance.'),
('Check the evidence','“Why this range?” opens its rationale, relevant context and review status.')]),
('Blood trends', 'Compare results across dates.',[
('Follow the change','Ferritin falls from 49 to 24 µg/L in this example.'),
('Keep ranges visible','The chart marks both lower limits; the full intervals sit below it.'),
('Act on the review','Add the clinician follow-up to your Performance Plan.')]),
('Nutrient pathways', 'A concept for blood markers and genetic context.',[
('Read measured nutrients','B12, folate and homocysteine retain their units and reference information.'),
('Keep test types separate','A genetic variant is not a nutrient level or a direct methylation measurement.'),
('Open the report','Review the findings with a clinician before changing your plan.')]),
('Wearable overview', 'Last night, alongside your usual values.',[
('See the essentials','Sleep duration, resting heart rate and HRV at a glance.'),
('Check the source','The measurement period and latest sync stay visible.'),
('Add how you feel','Your check-in gives the numbers context.')]),
('Wearable trends', 'One metric, with a personal baseline.',[
('Explore your history','View nightly HRV in milliseconds.'),
('See missing data','A missing night remains a gap; it is never filled with a guess.'),
('Share a useful trend','Add this view to a coach check-in with your permission.')]),
('Today\'s training', 'A session you can understand before you start.',[
('See the week','Today\'s run sits alongside strength, intervals and rest.'),
('Follow the session','Duration, effort and the three stages are visible.'),
('Log the outcome','Record effort and feedback for your coach.')]),
('Your nutrition plan', 'Food choices linked to your goals and routine.',[
('Work around training','Meals and snacks sit beside the planned session.'),
('Understand the plan','Open the goals, preferences and reviewed results behind it.'),
('Get support','Book a nutrition consultation from this layer.')]),
('Meals for the day', 'A practical food plan, with room to adapt.',[
('Open a meal','See portions, ingredients and allergens.'),
('Choose a swap','Replace a meal while keeping your preferences in view.'),
('Build a shopping list','Add the ingredients from your chosen meals.')]),
('Mental fitness\nwith Maya', 'Meet Maya and start an included practice.',[
('Get to know Maya','See her introduction, background and approach.'),
('Start with your plan','Included practices are clearly marked.'),
('Explore more access','Upgrade for more content, event preparation and live sessions.')]),
('Daily visualisation', 'A focused player for a short practice.',[
('Press play','Pause, skip back or follow the transcript.'),
('Stay with the practice','The knit remains at the periphery while controls stay clear.'),
('Add it to your day','Save the session to your Performance Plan.')]),
('Your connected plan', 'One place for the next action in every layer.',[
('Know what is next','See today\'s session, meals, practice and clinical follow-up.'),
('Return to the detail','Tap an item to reopen its layer.'),
('Book in-person support','Choose a Performance Centre and service.')]),
('Progress and sharing', 'See what you have done and choose what your coach sees.',[
('Track consistency','Review completed sessions, practices and check-ins.'),
('Control access','Wearables, blood results and mental activity have separate permissions.'),
('Keep support relevant','Your coach sees the information you choose to share.')]),
('The coach view', 'Shared information for a better conversation.',[
('See the context','Training, energy and sleep appear together.'),
('Respect each role','The clinical team manages blood-result follow-up.'),
('Review the plan','The coach can propose a change with the member.')]),
('Agree a change', 'A clear proposal before the plan changes.',[
('Compare sessions','Current and proposed duration sit side by side.'),
('Explain the adjustment','The coach adds a short personal message.'),
('Let the member respond','Alex can accept or reply. The agreed plan stays active meanwhile.')]),
('Find a centre', 'Book support from your Performance Plan.',[
('Choose a location','Search a place and filter by service.'),
('Compare the offering','See available services and the next appointment.'),
('Open the centre','View its location and select what you need.')]),
('Choose a service', 'Clear options before selecting a time.',[
('See what is included','The blood-test service includes collection and a clinician report.'),
('Mental fitness in the centre','A proposed Maya-trained coaching team could deliver sessions, subject to agreement.'),
('Check the price','Review the service details before continuing.')]),
('Choose a time', 'Date, availability and time zone in one view.',[
('Select a day','Choose from the centre\'s available dates.'),
('Select a slot','See the local time and appointment duration.'),
('Review the booking','Confirm the service and location before payment.')]),
('Review and pay', 'Everything needed for the booking decision.',[
('Check the appointment','Service, centre, date and time remain together.'),
('Confirm the total','The full price appears above the payment action.'),
('Review the terms','Cancellation terms appear before confirmation.')]),
('Booking confirmed', 'Your appointment, with the practical next steps.',[
('See the confirmation','The date, time, centre and payment status are visible.'),
('Prepare for the visit','Open directions, preparation and calendar options.'),
('Manage the booking','Return here to review or change the appointment.')]),
('Back in your plan', 'The appointment sits beside your daily actions.',[
('Keep it in view','The confirmed booking appears on the correct day.'),
('Open the details','Return to directions, preparation and booking management.'),
('Continue the journey','New results will return to Biology for review.')]),
]
assert len(copy)==len(pages)
for p,(title,intro,notes) in zip(pages,copy):
    p.update(title=title,intro=intro,notes=notes)
    p['status']='Product concept / fictional member data.'
    if p['section'].startswith('01 /'):
        p['status']='Illustrative results and lab intervals. Performance ranges are draft examples; clinical review pending.'
    if p['id']=='05-methylation':p['status']='Proposed test concept. Draft performance range; clinical review pending. Genetic context does not measure nutrient status.'
    if p['id'] in ['11-maya','12-mental-practice']:
        p['status']='Proposed IMULAB collaboration and access model; subject to agreement with Maya.'
    if int(p['id'][:2])>=17:
        p['status']='Concept booking flow / example centre, availability, services and prices. No booking or payment is made.'
    if p['id']=='03-marker-detail':
        p['screen_caption']='Biology / Vitamin D / standard and performance'
        p['source']=['Evidence context: Endocrine Society / vitamin D guideline','https://www.endocrine.org/clinical-practice-guidelines/vitamin-d-for-prevention-of-disease']
    if p['id']=='04-result-trend':
        p['source']=['Evidence context: ferritin / athlete-specific consensus','https://pubmed.ncbi.nlm.nih.gov/26512429/']
(root/'pages.json').write_text(json.dumps(pages,indent=2,ensure_ascii=False))
