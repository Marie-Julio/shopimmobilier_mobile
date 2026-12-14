/**
 * Kit de formulaires mobiles — à utiliser pour TOUS les formulaires de l'app.
 *
 *   <FormScreen
 *     title="Nouvelle réalisation"
 *     headerExtra={<FormStepper steps={['Infos', 'Photos']} current={etape} />}
 *     footer={<FormNavigation onPrev={...} onNext={...} nextLabel="Enregistrer" />}
 *     scrollViewProps={clavier.propsScrollView}
 *   >
 *     <FormSection title="Informations">
 *       <FormField label="Titre" required error={erreurs.titre}>
 *         <FormInput {...clavier.champ('titre')} value={titre} onChangeText={setTitre} />
 *       </FormField>
 *       <FormRow>
 *         <FormField label="Date" style={{ flex: 1 }}><FormDateInput value={date} onChange={setDate} /></FormField>
 *         <FormField label="Métier" style={{ flex: 1 }}><FormSelect value={m} options={opts} onChange={setM} /></FormField>
 *       </FormRow>
 *     </FormSection>
 *     {clavier.espaceClavier}
 *   </FormScreen>
 */
export * from './theme';
export * from './FormScreen';
export * from './FormHero';
export * from './FormFooter';
export * from './FormFields';
export * from './FormSelect';
export * from './FormDateInput';
